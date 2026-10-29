import { ref, computed } from 'vue';
import { productService } from '../services/productService';
import type { ProductResponseViewModel, CreateProductDTO } from '../../backend/src/viewmodels/ProductViewModel';

export const useProducts = () => {
  const products = ref<ProductResponseViewModel[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  const fetchProducts = async () => {
    isLoading.value = true;
    error.value = null;
    try {
      const response = await productService.getAll();
      if (response.success) {
        products.value = response.data;
      }
    } catch (e: any) {
      error.value = e.data?.message || e.message || 'Failed to fetch products';
      console.error(error.value);
    } finally {
      isLoading.value = false;
    }
  };

  const createProduct = async (dto: CreateProductDTO) => {
    isLoading.value = true;
    try {
      const response = await productService.create(dto);
      if (response.success) {
        products.value.unshift(response.data);
        return true;
      }
    } catch (e: any) {
      alert(e.data?.message || 'Failed to create product');
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  const updateProduct = async (id: number, data: Partial<CreateProductDTO>) => {
    isLoading.value = true;
    try {
      const response = await productService.update(id, data);
      if (response.success) {
        const index = products.value.findIndex(p => p.id === id);
        if (index !== -1) {
          products.value[index] = response.data;
        }
        return true;
      }
    } catch (e: any) {
      alert(e.data?.message || 'Failed to update product');
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  const deleteProduct = async (id: number) => {
    if (!confirm('คุณต้องการลบสินค้านี้ใช่หรือไม่?')) return;
    
    isLoading.value = true;
    try {
      const response = await productService.delete(id);
      if (response.success) {
        products.value = products.value.filter(p => p.id !== id);
      }
    } catch (e: any) {
      alert(e.data?.message || 'Failed to delete product (Admin only)');
    } finally {
      isLoading.value = false;
    }
  };

  const totalStockValue = computed(() => {
    return products.value.reduce((total, p) => {
      // costPrice is only available for Admins, so this might be undefined for others
      const cost = p.costPrice || 0;
      return total + (cost * p.stockQty);
    }, 0);
  });

  return {
    products,
    isLoading,
    error,
    totalStockValue,
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct
  };
};
