import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { v4 as uuidv4 } from "uuid";

import type MessageType from "@/types/message";
import Role from "@/types/roles";

export type SendingStatus = "pending" | "sending" | "streaming" | "sent" | "error";
export interface ClientMessage extends MessageType {
  sendingStatus?: SendingStatus;
}

export const useMessagesStore = defineStore("messages", () => {
  // объект с ключом chatId и значением со списком сообщений данного диалога
  const messagesByChatId = ref<Record<string, ClientMessage[]>>({});
  const initialMessage = ref<string | null>(null);

  const getMessages = computed(() => (chatId: string) =>
    messagesByChatId.value[chatId] ?? [],
  );

  const getPendingMessage = computed(() => (chatId: string) =>
    messagesByChatId.value[chatId]?.find(
      (message) => message.sendingStatus === "pending",
    ),
  );

  const getSendingMessage = computed(() => (chatId: string) =>
    messagesByChatId.value[chatId]?.find(
      (message) => message.sendingStatus === "sending",
    ),
  );

  function setMessages(chatId: string, messages: MessageType[]) {
    messagesByChatId.value[chatId] = messages;
  }

  function setMessageStatus(
    chatId: string,
    messageId: string,
    sendingStatus: SendingStatus,
  ) {
    const message = messagesByChatId.value[chatId]?.find(
      (item) => item.message_id === messageId,
    );

    if (message) {
      message.sendingStatus = sendingStatus;
    }
  }

  function addOptimisticMessage(chatId: string, content: string) {
    const now = new Date().toISOString();

    const message: ClientMessage = {
      message_id: uuidv4(),
      content,
      role: Role.USER,
      created_at: now,
      updated_at: now,
      sendingStatus: "pending",
    };

    messagesByChatId.value[chatId] ??= [];
    messagesByChatId.value[chatId].push(message);

    return message;
  }

  function markMessageAsFailed(chatId: string, messageId: string) {
    const message = messagesByChatId.value[chatId]?.find(
      (item) => item.message_id === messageId,
    );

    if (message) {
      message.sendingStatus = "error";
    }
  }

  function addStreamingMessage(chatId: string): ClientMessage {
    const message: ClientMessage = {
      message_id: uuidv4(),
      content: "",
      role: Role.ASSISTANT,
      sendingStatus: "streaming",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (!messagesByChatId.value[chatId]) {
      messagesByChatId.value[chatId] = [];
    }

    messagesByChatId.value[chatId].push(message);

    return message;
  }

  function removeMessage(chatId: string, messageId: string) {
    const list = messagesByChatId.value[chatId];
    const index = list?.findIndex((item) => item.message_id === messageId) ?? -1;
    if (list && index >= 0) list.splice(index, 1);
  }

  function finishStreamingMessage(chatId: string, messageId: string, saved: MessageType) {
    const list = messagesByChatId.value[chatId];
    const index = list?.findIndex((item) => item.message_id === messageId) ?? -1;
    if (list && index >= 0) list.splice(index, 1, { ...saved, sendingStatus: "sent" });
  }

  function updateMessageContent(
    chatId: string,
    messageId: string,
    content: string,
  ) {
    const message = messagesByChatId.value[chatId]?.find(
      (item) => item.message_id === messageId,
    );

    if (!message) {
      return;
    }

    message.content = content;
    message.updated_at = new Date().toISOString();
  }

  function $reset() {
    messagesByChatId.value = {};
    initialMessage.value = null;
  }

  return {
    messagesByChatId,
    initialMessage,
    getMessages,
    getPendingMessage,
    getSendingMessage,
    setMessages,
    setMessageStatus,
    addOptimisticMessage,
    markMessageAsFailed,
    addStreamingMessage,
    removeMessage,
    finishStreamingMessage,
    updateMessageContent,
    $reset,
  };
});
