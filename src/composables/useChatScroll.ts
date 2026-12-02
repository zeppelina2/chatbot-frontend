import { nextTick, ref, type Ref } from "vue";

// scrollTop может быть дробным, а scrollHeight и clientHeight округляются.
const distanceToBottom = (container: HTMLElement) =>
  container.scrollHeight - container.clientHeight - container.scrollTop;

export const useChatScroll = (externalContainerRef?: Ref<HTMLElement | null>) => {
  const internalContainerRef = ref<HTMLElement | null>(null);
  const containerRef = externalContainerRef ?? internalContainerRef;

  const isNearBottom = ref(true);

  const updateScrollPosition = () => {
    const container = containerRef.value;
    if (container) isNearBottom.value = distanceToBottom(container) < 150;
  };

  // Вызывать до обновления DOM, пока у списка ещё прежняя высота.
  const followBottomOnUpdate = async () => {
    const container = containerRef.value;
    if (!container || distanceToBottom(container) > 1) return;

    const previousTop = container.scrollTop;
    await nextTick();

    if (containerRef.value === container && container.scrollTop >= previousTop) {
      container.scrollTop = container.scrollHeight;
    }
  };

  const scrollToBottom = async (
    behavior: ScrollBehavior = "auto",
  ) => {
    await nextTick();

    const container = containerRef.value;

    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior,
    });
  };

  const scrollToMessage = async (
    messageId: string,
  ) => {
    await nextTick();

    const element = document.getElementById(
      `message-${messageId}`,
    );

    element?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return {
    containerRef,
    isNearBottom,
    updateScrollPosition,
    followBottomOnUpdate,
    scrollToBottom,
    scrollToMessage,
  };
};

