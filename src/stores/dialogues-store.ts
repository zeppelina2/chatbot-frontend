import { ref } from "vue";
import { defineStore } from "pinia";

import type DialogueType from "@/types/dialogue";

import { apiDialogueList, apiCreateDialogue, apiDeleteDialogue } from "@/api/dialogues";
import { apiGenerateDialogueName } from "@/api/llm";

export const useDialoguesStore = defineStore("dialogues", () => {
  const dialogues = ref<DialogueType[]>([]);
  const scrollToTopRequest = ref(0);

  const loadDialogues = async() => {
    try {
      const response = await apiDialogueList();

      dialogues.value = response.data.dialogues;
    } catch (error) {
      console.error("Ошибка загрузки диалогов:", error);
    }
  };

  const createDialogue = async() => {
    try {
      const response = await apiCreateDialogue();

      const { message: _message, ...dialogue } = response.data;

      dialogues.value.unshift(dialogue);

      return dialogue;
    } catch (error) {
      console.error("Ошибка создания диалога:", error);
      throw error;
    }
  };

  const deleteDialogue = async(chatId: string) => {
    try {
      await apiDeleteDialogue(chatId);

      dialogues.value = dialogues.value.filter(
        (dialogue) => dialogue.chat_id !== chatId,
      );

      return chatId;
    } catch (error) {
      console.error("Не удалось удалить диалог:", error);
      throw error;
    }
  };

  const generateDialogueName = async(firstUserMessage: string, chatId: string) => {
    try {
      const newDialogueWithGenerateNameResponse = await apiGenerateDialogueName(chatId, firstUserMessage);

      const { message: _message, ...dialogue } = newDialogueWithGenerateNameResponse.data;

      const dialogueIndex = dialogues.value.findIndex(
        (item) => item.chat_id === chatId
      );

      if (dialogueIndex !== -1 && dialogues.value[dialogueIndex]) {
        dialogues.value[dialogueIndex].name = dialogue.name;
        return dialogue;
      }

      throw "Ошибка генерации имени диалога: Диалог не найден по id"
    } catch (error) {
      console.error("Ошибка генерации имени диалога:", error);
      throw error;
    }
  };

  const moveDialogueToTop = (chatId: string) => {
    const index = dialogues.value.findIndex(
      (dialogue) => dialogue.chat_id === chatId,
    );

    // Диалог не найден или уже находится первым
    if (index <= 0) {
      return;
    }

    const [dialogue] = dialogues.value.splice(index, 1);

    if (!dialogue) {
      return;
    }

    dialogues.value.unshift(dialogue);
    scrollToTopRequest.value += 1;
  }

  const $reset = () => {
    dialogues.value = [];
    scrollToTopRequest.value = 0;
  }

  return {
    dialogues,
    scrollToTopRequest,
    loadDialogues,
    createDialogue,
    deleteDialogue,
    generateDialogueName,
    moveDialogueToTop,
    $reset,
  };
});
