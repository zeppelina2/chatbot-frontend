import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { LoadingType } from "@/types/loading";

export const useLoaderStore = defineStore("loader", () => {
  const initialLoading = (): Partial<Record<LoadingType, boolean>> => {
    return {
      [LoadingType.DIALOGUES]: false,
      [LoadingType.MESSAGES]: false,
      [LoadingType.CREATE_DIALOGUES]: false,
    };
  };

  const loading = ref(initialLoading());
  const generationByChatId = ref<Record<string, boolean>>({});

  const isLoading = computed(() => (type: LoadingType) =>
    Boolean(loading.value[type]),
  );

  const isGenerationLoading = computed(() => (chatId: string) =>
    Boolean(generationByChatId.value[chatId]),
  );

  const start = (type: LoadingType) => {
    loading.value[type] = true;
  };

  const stop = (type: LoadingType) => {
    loading.value[type] = false;
  };

  const startGeneration = (chatId: string) => {
    generationByChatId.value[chatId] = true;
  };

  const stopGeneration = (chatId: string) => {
    delete generationByChatId.value[chatId];
  };

  const $reset = () => {
    loading.value = initialLoading();
    generationByChatId.value = {};
  };

  return {
    loading,
    generationByChatId,
    isLoading,
    isGenerationLoading,
    start,
    stop,
    startGeneration,
    stopGeneration,
    $reset,
  };
});
