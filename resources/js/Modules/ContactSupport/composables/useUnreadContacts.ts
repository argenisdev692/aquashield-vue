/** Unread contact messages, for the sidebar badge and the header menu. */
import { useQueryCache } from '@pinia/colada';
import { useHeaderFeed } from '@/Modules/Shell/composables/useHeaderFeed';

const UNREAD_CONTACTS_KEY = ['contact-support', 'unread'];

export function useUnreadContacts() {
    return useHeaderFeed<Modules.ContactSupport.Data.ContactSupportPreviewData>({
        key: UNREAD_CONTACTS_KEY,
        url: '/contact-supports/unread',
        permission: 'VIEW_ANY_CONTACT_SUPPORT',
    });
}

/** For a screen that has just changed which messages are unread. */
export function useRefreshUnreadContacts(): () => void {
    const queryCache = useQueryCache();

    return () => void queryCache.invalidateQueries({ key: UNREAD_CONTACTS_KEY });
}
