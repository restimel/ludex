/** A reference of the text that the reader clicked, hovered or focused. */
export interface RefEvent {
    kind: string;
    /** The target as written: several zone ids are separated by commas. */
    id: string;
    /** The ids of the target. */
    ids: string[];
    /** The element of the reference in the text, where a connector line starts. */
    element: HTMLElement;
}
