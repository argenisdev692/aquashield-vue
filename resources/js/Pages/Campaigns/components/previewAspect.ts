/**
 * The canvas a scene is reviewed at: a 9:16 Reel in a 16:9 box would be cropped
 * to its middle third. Unknown values fall back to landscape.
 */
export const previewAspectClass = (aspectRatio: string): string => {
    switch (aspectRatio) {
        case '9:16':
            return 'aspect-[9/16]';
        case '1:1':
            return 'aspect-square';
        default:
            return 'aspect-video';
    }
};
