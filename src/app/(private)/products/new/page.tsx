import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { ProductPageForm } from '@/components/products/product-form'
import { forPage, requireOwner } from '@/server/auth/guard'

export const metadata: Metadata = { title: 'Новий продукт' }

export default async function NewProductPage() {
  await forPage(requireOwner)
  return (
    <RecordPage>
      <PageHeader title="Новий продукт" back="/products" />
      <ProductPageForm product={null} />
    </RecordPage>
  )
}
