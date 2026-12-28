import { useLingui } from '@lingui/react/macro';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  createProduct,
  deleteProduct,
  type Product,
  productsByCategoryQueryOptions,
  updateProduct
} from '@/api/products';

import type { ProductFormValues } from './product-form-drawer';

// Create, update and remove for the products of one category, each with its
// toasts.
//
// Cache: updates and removals apply optimistically (and roll back on error),
// while creates patch the cache on confirmation once the server assigns an id.
// All reconcile via invalidateQueries.
export function useProductMutations(categoryId: number) {
  const { t } = useLingui();
  const queryClient = useQueryClient();
  const { queryKey } = productsByCategoryQueryOptions(categoryId);

  const patchProducts = (update: (products: Product[]) => Product[]) => {
    queryClient.setQueryData(queryKey, (products) =>
      products
        ? update(products).sort((a, b) => a.title.localeCompare(b.title))
        : products
    );
  };

  const patchOptimistically = async (
    update: (products: Product[]) => Product[]
  ) => {
    await queryClient.cancelQueries({ queryKey });
    const previous = queryClient.getQueryData<Product[]>(queryKey);
    patchProducts(update);
    return { previous };
  };

  const rollback = (context: { previous?: Product[] } | undefined) => {
    if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
  };

  const create = useMutation({
    mutationFn: (values: ProductFormValues) =>
      createProduct({ ...values, category_id: categoryId }),
    onSuccess: (product) => {
      patchProducts((products) => [...products, product]);
      queryClient.invalidateQueries({ queryKey });
      toast.success(t`Product “${product.title}” added`);
    },
    onError: (error) => {
      toast.error(t`Failed to add product`, { description: error.message });
    }
  });

  const update = useMutation({
    mutationFn: ({ id, values }: { id: number; values: ProductFormValues }) =>
      updateProduct(id, values),
    onMutate: ({ id, values }) =>
      patchOptimistically((products) =>
        products.map((item) =>
          item.id === id
            ? {
                ...item,
                title: values.title,
                price: values.price,
                quantity: values.quantity,
                description: values.description ?? null
              }
            : item
        )
      ),
    onSuccess: (product) => {
      patchProducts((products) =>
        products.map((item) => (item.id === product.id ? product : item))
      );
      toast.success(t`Product “${product.title}” updated`);
    },
    onError: (error, _variables, context) => {
      rollback(context);
      toast.error(t`Failed to update product`, { description: error.message });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey })
  });

  const remove = useMutation({
    mutationFn: (product: Product) => deleteProduct(product.id),
    onMutate: (product) =>
      patchOptimistically((products) =>
        products.filter((item) => item.id !== product.id)
      ),
    onSuccess: (_, product) => {
      toast.success(t`Product “${product.title}” deleted`);
    },
    onError: (error, _product, context) => {
      rollback(context);
      toast.error(t`Failed to delete product`, { description: error.message });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey })
  });

  return { create, update, remove };
}
