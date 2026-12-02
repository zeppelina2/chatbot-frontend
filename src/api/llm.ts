import type MessageType from "@/types/message";
import Role from "@/types/roles";
import { api } from "@/api/axios";

export const apiGenerateWithTools = async (chatId: string, message: string) =>
  await api.post("/llm/generate_with_tools",
    {
      message,
    },
    {
      params: {
        chat_id: chatId,
      }
    }
  );

export const apiGenerateDialogueName = async (chatId: string, message: string) =>
  await api.put(`/llm/generate_dialogue_name/${chatId}`, { message });

interface StreamCallbacks {
  onDelta: (text: string) => void;
  onReset: () => void;
}

const isSavedReply = (value: unknown): value is MessageType => {
  return typeof value === "object" && value !== null
    && "role" in value && value.role === Role.ASSISTANT
    && "content" in value && typeof value.content === "string"
    && "message_id" in value && typeof value.message_id === "string"
    && "created_at" in value && typeof value.created_at === "string"
    && "updated_at" in value && typeof value.updated_at === "string";
};

export const apiStreamWithTools = (
  chatId: string,
  message: string,
  { onDelta, onReset }: StreamCallbacks,
): Promise<MessageType> => {
  return new Promise((resolve, reject) => {
    const path = api.getUri({ url: `/llm/ws/${encodeURIComponent(chatId)}` });
    const url = new URL(path, window.location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(url);

    const finish = () => {
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      socket.close();
    }

    const fail = (reason: string) => {
      finish();
      reject(new Error(reason));
    }

    socket.onopen = () => socket.send(JSON.stringify({ message }));
    socket.onerror = () => fail("Не удалось установить или сохранить соединение с сервером.");
    socket.onclose = () => fail("Соединение закрылось до подтверждения ответа.");

    socket.onmessage = ({ data }) => {
      try {
        const event = JSON.parse(data);
        switch (event?.type) {
          case "delta":
            if (typeof event.text !== "string") break;
            onDelta(event.text);
            return;
          case "reset":
            onReset();
            return;
          case "done":
            if (!isSavedReply(event.message)) break;
            finish();
            resolve(event.message);
            return;
          case "error":
            fail(typeof event.message === "string" ? event.message : "Ошибка генерации.");
            return;
        }
      } catch {
        fail("Ошибка разбора JSON или обработки входящего события.");
      }
      fail("Некорректное событие потока ответа.");
    };
  });
};
