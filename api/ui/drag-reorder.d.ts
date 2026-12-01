export interface DragReorderOpts {
    container: HTMLElement;
    /** 可拖的行，例如 `li[data-drag-group]`。 */
    rowSelector: string;
    /** 行里按下去不开拖的地方（例如「⋯」菜单钮）。 */
    ignoreSelector?: string;
    /** 现在能不能拖（锁着 / 只读 = false，手势原样放给点击和滚动）。 */
    canDrag: () => boolean;
    onDrop: (group: string, names: string[]) => void;
}
export declare function enableDragReorder(o: DragReorderOpts): {
    cancel: () => void;
};
