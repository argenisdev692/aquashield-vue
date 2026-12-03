/**
 * Parks an action that hit `password.confirm` and resumes it once the gate
 * succeeds. The passkey and two-factor sections share this contract.
 */
import { shallowRef } from 'vue';

export type PendingAction = () => Promise<void>;

export function usePasswordGate(resume: (action: PendingAction) => void) {
    const open = shallowRef(false);
    let parked: PendingAction | null = null;

    return {
        open,
        require: (action: PendingAction): void => {
            parked = action;
            open.value = true;
        },
        setOpen: (next: boolean): void => {
            if (!next) {
                parked = null;
            }

            open.value = next;
        },
        confirmed: (): void => {
            const action = parked;
            parked = null;
            open.value = false;

            if (action !== null) {
                resume(action);
            }
        },
    };
}
