declare const paths: {
    play: import("react").JSX.Element;
    pause: import("react").JSX.Element;
    back: import("react").JSX.Element;
    forward: import("react").JSX.Element;
    volume: import("react").JSX.Element;
    muted: import("react").JSX.Element;
    chapters: import("react").JSX.Element;
    pip: import("react").JSX.Element;
    theater: import("react").JSX.Element;
    fullscreen: import("react").JSX.Element;
    exitFullscreen: import("react").JSX.Element;
    skip: import("react").JSX.Element;
    close: import("react").JSX.Element;
};
export type MediaIconName = keyof typeof paths;
export declare function MediaIcon({ name }: {
    name: MediaIconName;
}): import("react").JSX.Element;
export {};
//# sourceMappingURL=icons.d.ts.map