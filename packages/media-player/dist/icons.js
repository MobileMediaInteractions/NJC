import { jsx as _jsx } from "react/jsx-runtime";
const paths = {
    play: _jsx("path", { d: "M7 4.5v15l12-7.5z", fill: "currentColor", stroke: "none" }),
    pause: _jsx("path", { d: "M7 5h3.5v14H7zM13.500 5H17v14h-3.500z", fill: "currentColor", stroke: "none" }),
    back: _jsx("path", { d: "M4 4v5h5M4.600 9A8 8 0 1 1 4 13" }),
    forward: _jsx("path", { d: "M20 4v5h-5M19.400 9A8 8 0 1 0 20 13" }),
    volume: _jsx("path", { d: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" }),
    muted: _jsx("path", { d: "M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5" }),
    chapters: _jsx("path", { d: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" }),
    pip: _jsx("path", { d: "M3.500 5h17v14h-17zM12.500 12h5.500v4.500h-5.500z" }),
    theater: _jsx("path", { d: "M3 7h18v10H3z" }),
    fullscreen: _jsx("path", { d: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" }),
    exitFullscreen: _jsx("path", { d: "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" }),
    skip: _jsx("path", { d: "M5 5l8 7-8 7zM17 5v14" }),
    close: _jsx("path", { d: "M6 6l12 12M18 6L6 18" }),
};
export function MediaIcon({ name }) {
    return _jsx("svg", { className: "harbor-media-icon", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false", children: paths[name] });
}
//# sourceMappingURL=icons.js.map