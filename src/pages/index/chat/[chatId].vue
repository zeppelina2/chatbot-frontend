<script setup lang="ts">
import { computed, ref, watch, nextTick } from "vue";
import { useRoute } from "vue-router";

import MessageList from "@/components/MessageList.vue";
import ChatInput from "@/components/ui/ChatInput.vue";
import BaseScrollArea from "@/components/ui/BaseScrollArea.vue";
import { useMessagesStore, type ClientMessage } from "@/stores/messages-store";
import { apiMessageList } from "@/api/messages";
import { apiStreamWithTools } from "@/api/llm";
import { useDialoguesStore } from "@/stores/dialogues-store";
import { useChatScroll } from "@/composables/useChatScroll";
import { useAuthStore } from "@/stores/auth-store";
import { useLoaderStore } from "@/stores/loader-store";

const route = useRoute("//chat/[chatId]");
const chatId = computed(() => route.params.chatId);
const messagesStore = useMessagesStore();
const messages = computed(() => {
  return messagesStore.getMessages(chatId.value);
});
const scrollAreaRef = ref<InstanceType<typeof BaseScrollArea> | null>(null);
const containerRef = computed<HTMLElement | null>(() => {
  return scrollAreaRef.value?.getContainer() ?? null;
});

const {
  isNearBottom,
  updateScrollPosition,
  scrollToBottom,
} = useChatScroll(containerRef);

const dialoguesStore = useDialoguesStore();

const auth = useAuthStore();
const loaderStore = useLoaderStore();
const isGenerationLoading = computed(() =>
  loaderStore.isGenerationLoading(chatId.value)
);

const errors = ref<Record<string, string>>({});

const loadMessages = async (id: string) => {
  const previous = messagesStore.messagesByChatId[id];
  const lastId = previous?.[previous.length - 1]?.message_id;
  const state = messagesStore.messagesByChatId;
  try {
    const { data } = await apiMessageList(id);
    if (messagesStore.messagesByChatId === state && state[id] === previous
      && previous?.[previous.length - 1]?.message_id === lastId && !loaderStore.isGenerationLoading(id)) {
      messagesStore.setMessages(id, data.messages);
    }
  } catch (error) {
    console.error("Ошибка загрузки сообщений:", error);
  }
};

const sendMessage = async (id: string, user: ClientMessage, generateName = false) => {
  const isCurrentSession = auth.captureSession();
  const isCurrentTurn = () => isCurrentSession() && !!messagesStore.messagesByChatId[id];
  let draftId: string | undefined;
  let text = "";
  delete errors.value[id];
  loaderStore.startGeneration(id);
  messagesStore.setMessageStatus(id, user.message_id, "sending");

  const ensureDraft = () => {
    if (!draftId || !messagesStore.getMessages(id).some((item) => item.message_id === draftId)) {
      draftId = messagesStore.addStreamingMessage(id).message_id;
    }

    return draftId;
  }

  try {
    if (generateName) {
      void dialoguesStore.generateDialogueName(user.content, id).catch((error) => {
        if (isCurrentSession()) console.error("Ошибка генерации имени диалога:", error);
      });
    }

    if (!isCurrentTurn()) return;

    const saved = await apiStreamWithTools(id, user.content, {
      onDelta(chunk) {
        if (!isCurrentTurn()) return;
        text += chunk;
        messagesStore.updateMessageContent(id, ensureDraft(), text);
      },
      onReset() {
        if (!isCurrentTurn()) return;
        if (draftId) messagesStore.removeMessage(id, draftId);
        draftId = undefined;
        text = "";
      },
    });

    if (!isCurrentTurn()) return;

    messagesStore.finishStreamingMessage(id, ensureDraft(), saved);
    messagesStore.setMessageStatus(id, user.message_id, "sent");

    // done содержит ID ответа. ID пользовательского сообщения приходит в истории.
    try {
      const { data } = await apiMessageList(id);

      if (isCurrentTurn()) {
        messagesStore.setMessages(id, data.messages);
      }
    } catch (error) {
      console.error("Не удалось обновить историю:", error);
    }
  } catch (error) {
    if (!isCurrentTurn()) return;

    if (draftId) messagesStore.removeMessage(id, draftId);

    messagesStore.markMessageAsFailed(id, user.message_id);
    errors.value[id] = error instanceof Error ? error.message : "Ошибка отправки сообщения.";
  } finally {
    // После logout в сторе уже может идти другой запрос.
    if (isCurrentSession()) {
      loaderStore.stopGeneration(id);
    }
  }
};

const handleSendMessage = async (content: string) => {
  const id = chatId.value;

  if (!content.trim() || loaderStore.isGenerationLoading(id)) return;

  const optimistic = messagesStore.addOptimisticMessage(id, content);
  dialoguesStore.moveDialogueToTop(id);

  scrollToBottom("smooth");

  await sendMessage(id, optimistic);
};

watch(chatId, async (id) => {
  if (!id) return;

  const pending = messagesStore.getPendingMessage(id);

  if (pending && !loaderStore.isGenerationLoading(id)) {
    await sendMessage(id, pending, true);
    return;
  } else if (!loaderStore.isGenerationLoading(id)) {
    await loadMessages(id);
  }

  if (chatId.value === id) await scrollToBottom();
}, { immediate: true });

// Следим за видимым чатом, включая возврат из другого диалога во время стрима.
watch(() => messages.value[messages.value.length - 1]?.content, async () => {
  const id = chatId.value;
  if (!isNearBottom.value) return;
  await nextTick();
  if (chatId.value === id && isNearBottom.value) await scrollToBottom();
});
</script>

<template>
  <q-page class="chat-page">
    <BaseScrollArea
      ref="scrollAreaRef"
      class="chat-page__scroll-area"
      @scroll="updateScrollPosition"
    >
      <div class="chat-page__messages">
        <p v-if="errors[chatId]" role="alert" className="ws-error">{{ errors[chatId] }}</p>
        <MessageList
          :messages="messages"
          :chat-id="chatId"
        />
      </div>
    </BaseScrollArea>

    <div class="chat-page__input">
      <ChatInput
        @send="handleSendMessage"
        :disabled="isGenerationLoading"
      />
    </div>
  </q-page>
</template>

<style scoped lang="scss">
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  padding-top: 66px;
  color: var(--text-primary);
  background:
    radial-gradient(
      circle at 82% 0%,
      var(--chat-background-glow),
      transparent 30%
    ),
    var(--surface-page);

  &__scroll-area {
    flex: 1;
    min-height: 0;
  }

  &__messages {
    min-height: 100%;
    padding: 0 24px 24px;
  }

  &__input {
    flex-shrink: 0;
    padding: 0 24px 24px;
    background-color: var(--surface-page);
  }
}

.ws-error {
  width: 100%;
  max-width: 780px;
  margin: 0 auto;
  padding: 24px 0 32px;
  box-sizing: border-box;
  text-align: right;
}

@media (max-width: 600px) {
  .chat-page {
    &__messages {
      padding-right: 16px;
      padding-bottom: 20px;
      padding-left: 16px;
    }

    &__input {
      padding: 12px 16px 16px;
    }
  }
}
</style>
