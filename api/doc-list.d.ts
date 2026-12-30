import { type DocListItem } from "./docs.ts";
export declare function createDocList(): {
    subscribe: () => void;
    items: () => DocListItem[];
    firstFrame: () => Promise<void>;
    findByName: (name: string) => DocListItem | null;
};
