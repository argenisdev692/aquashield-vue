/** jsdom has no layout observers; Reka UI primitives need them to exist. */
class ObserverStub {
    observe(): void {}

    unobserve(): void {}

    disconnect(): void {}
}

globalThis.ResizeObserver ??= ObserverStub as unknown as typeof ResizeObserver;
