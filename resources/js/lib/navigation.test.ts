import { describe, expect, it } from 'vitest';
import { groupedPrimaryNav, visiblePrimaryNav } from './navigation';

const accessPaths = ['/roles', '/permissions'];

const allPermissions = [
    'VIEW_ANY_LEAD',
    'VIEW_ANY_APPOINTMENT',
    'VIEW_ANY_AVAILABILITY_EXCEPTION',
    'VIEW_ANY_BLOG_CATEGORY',
    'VIEW_ANY_POST',
    'VIEW_ANY_SOCIAL_MEDIA',
    'VIEW_ANY_CAMPAIGNS',
    'VIEW_COMPANY_DATA',
    'VIEW_ANY_ROLE',
    'VIEW_ANY_PERMISSION',
    'VIEW_ANY_BACKUPS',
    'VIEW_ANY_ACTIVITY_LOGS',
];

const manageBoth = { manageAccess: true, manageStaff: true };

const accessItems = (permissions: string[], manageAccess: boolean) =>
    visiblePrimaryNav(permissions, { manageAccess, manageStaff: false }).filter((item) =>
        accessPaths.includes(item.href),
    );

describe('visiblePrimaryNav access catalogue', () => {
    it('shows Posts only with VIEW_ANY_POST', () => {
        expect(visiblePrimaryNav(['VIEW_ANY_POST']).some((item) => item.href === '/posts')).toBe(
            true,
        );
        expect(
            visiblePrimaryNav(['VIEW_ANY_BLOG_CATEGORY']).some((item) => item.href === '/posts'),
        ).toBe(false);
    });

    it('requires the manage-access capability and the matching view permission', () => {
        expect(accessItems(['VIEW_ANY_ROLE'], true).map((item) => item.href)).toEqual(['/roles']);
        expect(accessItems(['VIEW_ANY_PERMISSION'], true).map((item) => item.href)).toEqual([
            '/permissions',
        ]);
    });

    it('hides both links when the role lacks either the capability or the permission', () => {
        expect(accessItems(['VIEW_ANY_ROLE', 'VIEW_ANY_PERMISSION'], false)).toEqual([]);
        expect(accessItems([], true)).toEqual([]);
    });
});

describe('customers and properties', () => {
    it('sit in the Claims group, above Leads, each behind its own list permission', () => {
        const hrefs = (permissions: string[]) =>
            visiblePrimaryNav(permissions).map((item) => item.href);

        expect(hrefs(['VIEW_ANY_LEAD', 'VIEW_ANY_CUSTOMER', 'VIEW_ANY_PROPERTY'])).toEqual([
            '/dashboard',
            '/customers',
            '/properties',
            '/leads',
        ]);
        expect(hrefs(['VIEW_ANY_PROPERTY'])).toEqual(['/dashboard', '/properties']);
    });
});

describe('groupedPrimaryNav', () => {
    it('leads with the unlabelled Dashboard row and groups the rest by the job at hand', () => {
        const groups = groupedPrimaryNav(allPermissions, manageBoth);

        expect(groups.map((group) => group.label)).toEqual([
            undefined,
            'Sales',
            'Marketing',
            'Administration',
        ]);
        expect(groups[0].items.map((item) => item.href)).toEqual(['/dashboard']);
        expect(groups[1].items.map((item) => item.href)).toEqual([
            '/leads',
            '/appointments',
            '/availability',
        ]);
        expect(groups[2].items.map((item) => item.href)).toEqual([
            '/posts',
            '/blog-categories',
            '/social-media',
            '/campaigns',
        ]);
        expect(groups[3].items.map((item) => item.href)).toEqual([
            '/company-data/edit',
            '/users',
            '/roles',
            '/permissions',
            '/backups',
            '/activity',
        ]);
    });

    it('drops an empty section instead of rendering its heading', () => {
        const groups = groupedPrimaryNav([], { manageAccess: false, manageStaff: false });

        expect(groups.map((group) => group.label)).toEqual([undefined]);
        expect(groups[0].items.map((item) => item.href)).toEqual(['/dashboard']);
    });
});

describe('rail groups', () => {
    it('lists the work sections only: settings opens from the avatar', () => {
        const groups = groupedPrimaryNav(allPermissions, manageBoth);

        expect(groups.map((group) => group.label)).toEqual([
            undefined,
            'Sales',
            'Marketing',
            'Administration',
        ]);
        expect(groups.flatMap((group) => group.items.map((item) => item.href))).not.toContain(
            '/settings/profile',
        );
    });
});

describe('catalog groups', () => {
    const catalogPermissions = [
        'INSURANCE_COMPANY',
        'PUBLIC_COMPANY',
        'ALLIANCE_COMPANY',
        'MORTGAGE_COMPANY',
        'CLAIM_STATU',
        'TYPE_DAMAGE',
        'CAUSE_OF_LOSS',
        'ZONE',
        'PRODUCT',
        'CATEGORY_PRODUCT',
        'SERVICE_CATEGORY',
        'EMAIL_DATA',
    ].map((module) => `VIEW_ANY_${module}`);

    it('splits the catalogs into partners and setup', () => {
        const groups = groupedPrimaryNav(catalogPermissions).map((group) => [
            group.label,
            group.items.map((item) => item.href),
        ]);

        expect(groups.slice(1)).toEqual([
            [
                'Partners',
                [
                    '/insurance-companies',
                    '/public-companies',
                    '/mortgage-companies',
                    '/alliance-companies',
                ],
            ],
            [
                'Setup',
                [
                    '/claim-statuses',
                    '/type-damages',
                    '/cause-of-losses',
                    '/zones',
                    '/products',
                    '/category-products',
                    '/service-categories',
                ],
            ],
            ['Administration', ['/email-data']],
        ]);
    });
});
