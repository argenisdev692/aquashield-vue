/**
 * The document title, the first thing a screen reader announces and what tells
 * browser tabs apart (WCAG 2.4.2). Pages pass only their own name to `<Head>`.
 */
const APP_NAME = 'AquaShield';

export const formatPageTitle = (title: string): string => {
    if (title === '') {
        return `${APP_NAME} Operations`;
    }

    return title.includes(APP_NAME) ? title : `${title} · ${APP_NAME}`;
};
