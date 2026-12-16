// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    decodeBase64Url,
    encodeBase64Url,
    parseRegistrationOptions,
    parseVerificationOptions,
    serialiseAssertion,
} from './webauthn';

/**
 * The server speaks unpadded base64url and the browser speaks `ArrayBuffer`. A
 * slip in either direction fails every passkey ceremony.
 */
const bytes = (...values: number[]): ArrayBuffer => new Uint8Array(values).buffer;

afterEach(() => vi.unstubAllGlobals());

describe('base64url', () => {
    it('is URL-safe and unpadded, and reads its own output', () => {
        const encoded = encodeBase64Url(bytes(251, 255, 254, 1));

        expect(encoded).toBe('-__-AQ');
        expect(Array.from(decodeBase64Url(encoded))).toEqual([251, 255, 254, 1]);
    });
});

describe('parseVerificationOptions', () => {
    it('decodes the challenge and the allowed credentials', () => {
        const options = parseVerificationOptions({
            options: {
                challenge: 'AQID',
                rpId: 'localhost',
                userVerification: 'required',
                allowCredentials: [{ id: 'BAU' }, { id: '' }],
            },
        });

        expect(Array.from(options?.challenge as Uint8Array)).toEqual([1, 2, 3]);
        expect(options?.userVerification).toBe('required');
        expect(options?.allowCredentials).toHaveLength(1);
    });

    it.each([null, {}, { options: { rpId: 'localhost' } }, { options: { challenge: 'AQID' } }])(
        'refuses %j',
        (payload) => {
            expect(parseVerificationOptions(payload)).toBeNull();
        },
    );
});

describe('parseRegistrationOptions', () => {
    const options = {
        challenge: 'AQID',
        rp: { id: 'localhost', name: 'App' },
        user: { id: 'BAU', name: 'ada@example.com' },
        pubKeyCredParams: [{ alg: -7 }],
    };

    it('decodes the binary members and names the user', () => {
        const parsed = parseRegistrationOptions({ options });

        expect(Array.from(parsed?.user.id as Uint8Array)).toEqual([4, 5]);
        expect(parsed?.user.displayName).toBe('ada@example.com');
        expect(parsed?.pubKeyCredParams).toEqual([{ type: 'public-key', alg: -7 }]);
    });

    it('refuses options with no usable algorithm', () => {
        expect(
            parseRegistrationOptions({ options: { ...options, pubKeyCredParams: [{}] } }),
        ).toBeNull();
    });
});

describe('serialiseAssertion', () => {
    it('sends every binary member as base64url', () => {
        class Response {
            clientDataJSON = bytes(1);
            authenticatorData = bytes(2);
            signature = bytes(3);
            userHandle = null;
        }
        vi.stubGlobal('AuthenticatorAssertionResponse', Response);

        const serialised = serialiseAssertion({
            id: 'cred',
            rawId: bytes(4),
            type: 'public-key',
            response: new Response(),
        } as unknown as PublicKeyCredential);

        expect(serialised).toEqual({
            id: 'cred',
            rawId: 'BA',
            type: 'public-key',
            response: { clientDataJSON: 'AQ', authenticatorData: 'Ag', signature: 'Aw' },
        });
    });
});
