import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/layout/page-header'
import { RecordMenu } from '@/components/layout/record-menu'
import { RecordPage } from '@/components/layout/record-page'
import { ProductPageForm } from '@/components/products/product-form'
import { forPage } from '@/server/auth/guard'
import { getProduct } from '@/server/queries/products'

export const metadata: Metadata = { title: 'Продукт' }

export default async function ProductPage({ params }: PageProps<'/products/[id]'>) {
  const { id } = await params
  const product = await forPage(() => getProduct(id))
  if (!product) notFound()
  return (
    <RecordPage>
      <PageHeader title={product.name} back="/products">
        <RecordMenu kind="product" id={product.id} version={product.version} name={product.name} list="/products" />
      </PageHeader>
      <ProductPageForm product={product} />
    </RecordPage>
  )
}
