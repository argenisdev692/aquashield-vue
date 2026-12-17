/**
 * Adds a customer from the property picker, without leaving the property. A
 * JSON request to the same route as the customer form: the server answers with
 * the new person as a picker option, or a 422 with the field errors.
 */
import { useMutation, useQueryCache } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import type { QuickCustomerValues } from '../schemas/customer';
import { isCustomerOption, type CustomerOption } from '../signers';

export function useCreateCustomer() {
    const queryCache = useQueryCache();

    return useMutation({
        mutation: async (values: QuickCustomerValues): Promise<CustomerOption> => {
            const payload = await requestJson('/customers', { method: 'POST', body: values });

            if (!isCustomerOption(payload)) {
                throw new Error('The new customer came back in an unexpected shape.');
            }

            return payload;
        },
        onSuccess: () => {
            void queryCache.invalidateQueries({ key: ['customers', 'options'] });
        },
    });
}
