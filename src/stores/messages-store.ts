import { defineStore } from "pinia";

import MessageType from "@/types/message";
import Role from "@/types/roles";

export type SendingStatus = "pending" | "sending" | "streaming" | "sent" | "error";
export interface ClientMessage extends MessageType {
  sendingStatus?: SendingStatus;
}

export const useMessagesStore = defineStore("messages", {
  state: () => ({
    // объект с ключом chatId и значением со списком сообщений данного диалога
    messagesByChatId: {} as Record<string, ClientMessage[]>,
    initialMessage: null as string | null,
  }),

  getters: {
    getMessages: (state) => (chatId: string) => {
      return state.messagesByChatId[chatId] ?? [];
    },
    getPendingMessage: (state) => (chatId: string) => {
      return state.messagesByChatId[chatId]?.find(
        (message) => message.sendingStatus === "pending",
      );
    },
    getSendingMessage: (state) => (chatId: string) => {
      return state.messagesByChatId[chatId]?.find(
        (message) => message.sendingStatus === "sending",
      );
    },
  },

  actions: {
    setMessages(chatId: string, messages: MessageType[]) {
      this.messagesByChatId[chatId] = messages;
    },

    setMessageStatus(
      chatId: string,
      messageId: string,
      sendingStatus: SendingStatus,
    ) {
      const message = this.messagesByChatId[chatId]?.find(
        (item) => item.message_id === messageId,
      );

      if (message) {
        message.sendingStatus = sendingStatus;
      }
    },

    addOptimisticMessage(chatId: string, content: string) {
      const now = new Date().toISOString();

      const message: ClientMessage = {
        message_id: crypto.randomUUID(),
        content,
        role: Role.USER,
        created_at: now,
        updated_at: now,
        sendingStatus: "pending",
      };

      this.messagesByChatId[chatId] ??= [];
      this.messagesByChatId[chatId].push(message);

      return message;
    },

    markMessageAsFailed(chatId: string, messageId: string) {
      const message = this.messagesByChatId[chatId]?.find(
        (item) => item.message_id === messageId,
      );

      if (message) {
        message.sendingStatus = "error";
      }
    },

    addStreamingMessage(chatId: string): ClientMessage {
      const message: ClientMessage = {
        message_id: crypto.randomUUID(),
        content: "",
        role: Role.ASSISTANT,
        sendingStatus: "streaming",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (!this.messagesByChatId[chatId]) {
        this.messagesByChatId[chatId] = [];
      }

      this.messagesByChatId[chatId].push(message);

      return message;
    },

    removeMessage(chatId: string, messageId: string) {
      const list = this.messagesByChatId[chatId];
      const index = list?.findIndex((item) => item.message_id === messageId) ?? -1;
      if (list && index >= 0) list.splice(index, 1);
    },

    finishStreamingMessage(chatId: string, messageId: string, saved: MessageType) {
      const list = this.messagesByChatId[chatId];
      const index = list?.findIndex((item) => item.message_id === messageId) ?? -1;
      if (list && index >= 0) list.splice(index, 1, { ...saved, sendingStatus: "sent" });
    },

    updateMessageContent(
      chatId: string,
      messageId: string,
      content: string,
    ) {
      const message = this.messagesByChatId[chatId]?.find(
        (item) => item.message_id === messageId,
      );

      if (!message) {
        return;
      }

      message.content = content;
      message.updated_at = new Date().toISOString();
    },
  },
});
