import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  BoxesIcon,
  CheckCircleIcon,
  ExternalLinkIcon,
  ImageIcon,
  LayersIcon,
  ListChecksIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  SpinnerIcon,
  TrashIcon,
} from '../../../components/ui/icons.tsx'
import { IconAction } from '../../../components/ui/IconAction.tsx'
import type {
  ProductDetail,
  ProductImage as ProductImageData,
  ProductListItem,
  ProductMediaInput,
} from '../../../lib/api/endpoints.ts'
import { formatDate } from '../../../lib/format.ts'
import { sameFile } from '../../../app/store/productPatch.ts'
import {
  APD_KEY,
  APD_NAMESPACE,
  canAddDescriptionSections,
  readDescriptionSections,
  type DescriptionSections,
} from '../utils/descriptionSections.ts'
import {
  htmlToText,
  safeUrl,
  shopifyAdminProductUrl,
  statusLabel,
  storefrontProductUrl,
  svgImageWarning,
} from '../utils/format.ts'
import { classifySync, readableSyncError } from '../utils/sync.ts'
import { useProductSyncHistory } from '../hooks/useProductSyncHistory.ts'
import { toSlides, type LightboxSlide } from '../utils/slides.ts'
import { CopyButton } from '../../../components/ui/CopyButton.tsx'
import {
  DETAIL_CARD as CARD,
  DETAIL_TD as TD,
  DETAIL_TH as TH,
  DetailEmpty as Empty,
  DetailSkeleton as PanelSkeleton,
  DetailTable as TableWrap,
  Field,
  FieldGrid,
} from '../../../components/ui/DetailSection.tsx'
import { preloadRichTextEditor } from '../../../components/ui/richTextEditorChunk.ts'
import { SafeHtml } from '../../../components/ui/SafeHtml.tsx'
import type { LocalMediaItem } from '../../../app/store/productsSlice.ts'
import { ScrollRow } from '../../../components/ui/ScrollRow.tsx'
import { useAddLocalMedia, useLocalMedia } from '../hooks/useLocalMedia.ts'
import { usePendingMedia } from '../hooks/usePendingMedia.ts'
import { useMediaReorder } from '../hooks/useMediaReorder.ts'
import { MainImageMark, MediaOrderNote } from './MediaOrderNote.tsx'
import { useImageAltSave } from '../hooks/useImageAltSave.ts'
import { useLockKeys } from '../hooks/useLockKeys.ts'
import {
  useSectionEdit,
  type SavedHandler,
  type SectionEdit,
} from '../hooks/useSectionEdit.ts'
import {
  CategoryField,
  DescriptionField,
  HandleField,
  ProductTypeField,
  TemplateSuffixField,
  TitleField,
  VendorField,
} from './edit/BasicsSection.tsx'
import { AddCollectionDialog } from './AddCollectionDialog.tsx'
import { CustomFieldForm } from './CustomFieldForm.tsx'
import { isCrmOnlyNamespace } from '../utils/editDraft.ts'
import { useShopifyFields } from '../hooks/useShopifyFields.ts'
import { CollectionAdder } from './CollectionAdder.tsx'
import { DescriptionSectionsSection as DescriptionSectionsEditor } from './edit/DescriptionSectionsSection.tsx'
import {
  EditableCard,
  EditableTab,
  SectionEditControls,
} from './edit/EditableSection.tsx'
import { InventorySection as InventoryEditor } from './edit/InventorySection.tsx'
import { MediaSection as MediaEditor } from './edit/MediaSection.tsx'
import { MetafieldsSection as MetafieldsEditor } from './edit/MetafieldsSection.tsx'
import { SeoSection as SeoEditor } from './edit/SeoSection.tsx'
import { TAG_CHIP, TagsSection as TagsEditor } from './edit/TagsSection.tsx'
import { VariantsEditPage } from './edit/VariantsEditPage.tsx'
import {
  formatMetafieldValue,
  metafieldName,
  metafieldTypeLabel,
  rawMetafieldValue,
  type MetafieldDisplay,
} from '../utils/metafields.ts'
import { DescriptionAccordion } from './DescriptionAccordion.tsx'
import { AddMediaDialog } from './AddMediaDialog.tsx'
import { LocalMediaTile, LocalPreview } from './LocalMediaTile.tsx'
import { RemoveCollectionDialog } from './RemoveCollectionDialog.tsx'
import { DeleteMediaDialog } from './DeleteMediaDialog.tsx'
import { MetafieldDetailsModal } from './MetafieldDetailsModal.tsx'
import { AltCaption, LocationCell, ProductTextCell, StockCell } from './InlineEdits.tsx'
import { ProductImage } from './ProductImage.tsx'
import { ProductLightbox } from './ProductLightbox.tsx'
import { AddVariantDialog } from './edit/AddVariantDialog.tsx'
import { VariantCombinations } from './VariantCombinations.tsx'

// Which validation problems belong to each editable section (see useSectionEdit).
const SPEC_ERRORS = [
  'title',
  'vendor',
  'productType',
  'handle',
  'templateSuffix',
  'category',
] as const
const NO_ERRORS = [] as const
const SEO_ERRORS = ['seoTitle', 'seoDescription', 'templateSuffix'] as const
const SECTIONS_ERRORS = ['descriptionSections'] as const
const VARIANT_ERRORS = ['variants', 'options', 'addedOptions', 'newVariants'] as const
const MEDIA_ERRORS = ['images'] as const
const METAFIELD_ERRORS = ['metafields'] as const

const yesNo = (value: boolean | null | undefined) =>
  value === null || value === undefined ? null : value ? 'Yes' : 'No'
const date = (value: string | null | undefined) => (value ? formatDate(value) : null)
const num = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : value.toLocaleString('en-GB')

function ExternalLink({
  href,
  children,
}: {
  href: string | null | undefined
  children: ReactNode
}) {
  const safe = safeUrl(href)
  if (!safe) return null
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent hover:text-accent-hover inline-flex max-w-full items-center gap-1.5 font-medium break-all"
    >
      {children}
      <ExternalLinkIcon width={14} height={14} className="shrink-0" />
    </a>
  )
}

// --- Overview --------------------------------------------------------------

/** The spec rows shown in Overview. */
function getSpecs(product: ProductDetail): [string, ReactNode][] {
  return [
    ['Vendor / Brand', product.vendor],
    ['Product type', product.product_type],
    ['Category', product.category?.name ?? product.category?.full_path],
    [
      'Handle',
      <span key="handle" className="flex items-center gap-1.5 font-mono text-[0.85rem]">
        <span className="min-w-0 break-all">{product.handle}</span>
        <CopyButton value={product.handle} label="Copy handle" />
      </span>,
    ],
    ['Shopify ID', product.shopify_id],
    ['Variants', num(product.variants_count ?? product.variants.length)],
    ['Media', num(product.media_count ?? product.images.length)],
    ['Gift card', yesNo(product.gift_card)],
    ['Tracks inventory', yesNo(product.tracks_inventory)],
    ['Single variant', yesNo(product.has_only_default_variant)],
    ['Requires selling plan', yesNo(product.requires_selling_plan)],
    ['Template', product.template_suffix],
  ]
}

interface OverviewProps {
  product: ProductDetail | null
  preview: ProductListItem | null
  /** Called after a section of the product is saved here. */
  onSaved?: SavedHandler
}

export function OverviewPanel({ product, preview, onSaved }: OverviewProps) {
  const title = product?.title ?? preview?.title ?? ''
  const imageUrl =
    // The images come sorted, the first being the main one.
    product?.images[0]?.url ?? product?.featured_image_url ?? preview?.image_url ?? null
  const heroSrc = safeUrl(imageUrl)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const altEditor = useImageAltSave(product, onSaved)
  const order = useMediaReorder(product, onSaved)
  // Which of the product's tags are lock keys (marked with a small lock).
  const lockKeys = useLockKeys(product?.shop?.key)

  // Collections are added and removed straight away (each after its own question), not with
  // the card's Save, so their dialogs live here, outside the card being edited — an Escape in
  // a dialog must never reach the card and discard its edit.
  // The name chosen with Add, waiting for "Yes, add" (or "Yes, create" for a new one).
  const [addingCollection, setAddingCollection] = useState<{
    name: string
    isNew: boolean
  } | null>(null)
  // The collection whose ✕ was clicked, waiting for "Remove".
  const [removingCollection, setRemovingCollection] = useState<
    ProductDetail['collections'][number] | null
  >(null)
  // What the backend said about a collection it just made.
  const [createdCollection, setCreatedCollection] = useState<string | null>(null)
  // Bumped when a collection went in, so the add box starts empty for the next one.
  const [adderKey, setAdderKey] = useState(0)

  const description = useMemo(() => htmlToText(product?.description_html), [product])
  // The description sections the store's description app saves in the `apd` metafield.
  const sections = useMemo(() => readDescriptionSections(product), [product])

  // The lightbox pages through every product image. The hero image is normally
  // one of them; if it isn't (still loading, or a featured image that isn't in
  // the list) it's put first so "View Full" always opens on what's shown.
  // Pictures just chosen from the computer show here at once, from their own previews, until
  // the store's copies are in the product.
  const local = useLocalMedia(product)
  const localImages = useMemo(
    () =>
      local.items.filter(
        (item) =>
          item.mediaType === 'IMAGE' &&
          item.status !== 'failed' &&
          item.previewUrl !== '',
      ),
    [local.items],
  )
  const gallery = useMemo<LightboxSlide[]>(
    () => [
      ...(product ? toSlides(product.images, title) : []),
      ...localImages.map((item) => ({ src: item.previewUrl, alt: item.name })),
    ],
    [product, title, localImages],
  )
  const hero: LightboxSlide | null = heroSrc
    ? { src: heroSrc, alt: title }
    : (gallery[0] ?? null)
  const heroInGallery = hero !== null && gallery.some((slide) => slide.src === hero.src)
  const slides = hero && !heroInGallery ? [hero, ...gallery] : gallery
  const offset = slides.length - gallery.length
  const heroIndex = hero ? slides.findIndex((slide) => slide.src === hero.src) : -1

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <div className={`${CARD} relative p-3`}>
          {heroIndex >= 0 ? (
            <>
              <button
                type="button"
                onClick={() => setLightboxIndex(heroIndex)}
                aria-label={`View ${title} full size`}
                className="focus-visible:outline-accent block w-full cursor-zoom-in rounded-xl border-none bg-transparent p-0 focus-visible:outline-2"
              >
                {heroSrc ? (
                  <ProductImage src={imageUrl} alt={title} size="xl" />
                ) : (
                  <LocalPreview item={localImages[0]} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setLightboxIndex(heroIndex)}
                className="border-border bg-bg text-text hover:border-accent absolute right-6 bottom-6 flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[0.78rem] font-semibold shadow-sm transition-colors"
              >
                <ExternalLinkIcon width={14} height={14} />
                View Full
              </button>
            </>
          ) : (
            <ProductImage src={imageUrl} alt={title} size="xl" />
          )}
        </div>

        {gallery.length > 0 && (
          <div ref={order.container} className={`${CARD} flex flex-col gap-2 p-3`}>
            {/* One row of thumbnails that scrolls sideways — however many images there are. */}
            <ScrollRow label="Product media">
              {gallery.map((slide, index) => (
                <li
                  key={slide.id ?? `${slide.src}-${index}`}
                  {...order.itemProps(slide.id)}
                  className={`relative w-[4.5rem] shrink-0 snap-start rounded-lg ${order.enabled && slide.id ? 'cursor-grab' : ''} ${order.itemClass(slide.id)}`}
                >
                  {index === 0 && order.movable && <MainImageMark />}
                  <button
                    type="button"
                    {...order.keyProps(slide.id)}
                    onClick={() => setLightboxIndex(index + offset)}
                    aria-label={`Open image ${index + 1} of ${gallery.length}`}
                    className="hover:border-accent focus-visible:outline-accent block w-full cursor-zoom-in overflow-hidden rounded-lg border border-transparent bg-transparent p-0 transition-colors focus-visible:outline-2"
                  >
                    {slide.src.startsWith('blob:') ? (
                      <img
                        src={slide.src}
                        alt={slide.alt}
                        decoding="async"
                        className="border-border bg-surface aspect-square w-full rounded-lg border object-cover"
                      />
                    ) : (
                      <ProductImage src={slide.src} alt={slide.alt} size="thumb" />
                    )}
                  </button>
                </li>
              ))}
            </ScrollRow>
            <MediaOrderNote order={order} />
          </div>
        )}

        <ProductLightbox
          slides={slides}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          altEditor={altEditor}
        />
      </div>

      {!product ? (
        <PanelSkeleton />
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          <EditableCard
            product={product}
            title="Product Specifications"
            count={getSpecs(product).length}
            icon={LayersIcon}
            what="specifications"
            errorPrefixes={SPEC_ERRORS}
            onSaved={onSaved}
            view={
              <div className="flex flex-col gap-5">
                <FieldGrid>
                  {getSpecs(product).map(([label, value]) => (
                    <Field key={label} label={label}>
                      {value}
                    </Field>
                  ))}
                </FieldGrid>
                {/* Tags are shown here, but can only be changed while the card is edited. */}
                <TagsBlock>
                  <TagsView tags={product.tags} lockKeys={lockKeys} />
                </TagsBlock>
                {/* Collections too: shown here, added and removed while the card is edited. */}
                <CollectionsBlock
                  collections={product.collections}
                  message={createdCollection}
                />
              </div>
            }
            editor={(section) => (
              <div className="flex flex-col gap-5">
                <TitleField {...section} />
                <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2">
                  <VendorField {...section} />
                  <ProductTypeField {...section} />
                  <TemplateSuffixField {...section} />
                  <HandleField {...section} />
                </div>
                <CategoryField {...section} />
                <TagsBlock>
                  <TagsEditor {...section} />
                </TagsBlock>
                {/* The live product, not the edit's frozen copy: a collection changes at once. */}
                <CollectionsBlock
                  collections={product.collections}
                  message={createdCollection}
                  editor={
                    <CollectionAdder
                      key={adderKey}
                      product={product}
                      autoFocus={false}
                      onChoose={(name, isNew) => setAddingCollection({ name, isNew })}
                      onRemove={setRemovingCollection}
                    />
                  }
                />
              </div>
            )}
          />

          {addingCollection !== null && (
            <AddCollectionDialog
              key={`${addingCollection.isNew ? 'new' : 'add'}-${addingCollection.name}`}
              product={product}
              collectionName={addingCollection.name}
              isNew={addingCollection.isNew}
              onClose={() => setAddingCollection(null)}
              onDone={(outcome) => {
                setAddingCollection(null)
                setAdderKey((key) => key + 1)
                if (outcome.created) {
                  setCreatedCollection(outcome.message)
                  return
                }
                setCreatedCollection(null)
                onSaved?.(outcome.result, product, { collections_add: [outcome.name] })
              }}
            />
          )}

          {removingCollection && (
            <RemoveCollectionDialog
              key={removingCollection.id}
              product={product}
              collection={removingCollection}
              onClose={() => setRemovingCollection(null)}
              onDone={(result) => {
                setRemovingCollection(null)
                setCreatedCollection(null)
                onSaved?.(result, product, {
                  collections_remove: [removingCollection.title],
                })
              }}
            />
          )}

          {/* The product's own description (description_html), first: with sections it is the
              "Shopify description", then the sections (Product Description, Product
              Information…) the product page shows. */}
          <EditableCard
            product={product}
            title={sections ? 'Shopify description' : 'Description'}
            icon={CheckCircleIcon}
            defaultOpen={false}
            what={sections ? 'Shopify description' : 'description'}
            onEditIntent={preloadRichTextEditor}
            errorPrefixes={NO_ERRORS}
            onSaved={onSaved}
            view={
              description ? (
                <SafeHtml
                  html={product.description_html ?? ''}
                  className="text-text text-[0.9rem] leading-relaxed"
                />
              ) : (
                <p className="text-text-muted text-[0.9rem]">No description.</p>
              )
            }
            editor={(section) => <DescriptionField {...section} />}
          />
          {sections ? (
            // The description app's sections (metafield apd): the accordion customers see.
            <DescriptionSectionsBlock
              product={product}
              sections={sections}
              onSaved={onSaved}
            />
          ) : (
            // None yet: offer to add them (the save creates the apd metafield).
            canAddDescriptionSections(product) && (
              <DescriptionSectionsBlock
                product={product}
                sections={null}
                onSaved={onSaved}
              />
            )
          )}
        </div>
      )}
    </div>
  )
}

// --- Description sections ----------------------------------------------------------

/**
 * A product with no description sections yet: a dashed card saying what they are, with **Add
 * sections**, which opens the same editor as the pencil (a text editor each for Product
 * Description and Product Information).
 */
function NoDescriptionSections({ onAdd }: { onAdd: () => void }) {
  return (
    <section
      aria-label="Product description & information"
      className="border-border-strong bg-bg flex flex-col items-start gap-3 rounded-2xl border border-dashed p-5 sm:flex-row sm:items-center"
    >
      <span className="bg-accent-tint text-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
        <ListChecksIcon width={18} height={18} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="m-0 text-[0.95rem] font-semibold">
          Product description &amp; information
        </h3>
        <p className="text-text-muted m-0 text-[0.82rem] leading-snug">
          No sections yet. Add the accordion customers see on the product page — Product
          Description and Product Information.
        </p>
      </div>
      <button
        type="button"
        onClick={onAdd}
        onPointerEnter={preloadRichTextEditor}
        onFocus={preloadRichTextEditor}
        className="bg-accent text-accent-contrast hover:bg-accent-hover inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-none px-3.5 text-[0.82rem] font-semibold shadow-sm transition-colors"
      >
        <PlusIcon width={16} height={16} />
        Add sections
      </button>
    </section>
  )
}

/**
 * The description sections (Product Description, Product Information…) shown on their own
 * as an accordion, closed to begin with — there is no "Description" card around them. A
 * slim row above has just the pencil, which turns all the sections into an editor in place
 * (a text editor each for Product Description and Product Information). Saving sends the product's `apd`
 * metafield (`metafields` of `PUT /products/{id}`). With no sections yet (`sections` null)
 * the view is `NoDescriptionSections`, and the first save creates the metafield.
 */
function DescriptionSectionsBlock({
  product,
  sections,
  onSaved,
}: {
  product: ProductDetail
  sections: DescriptionSections | null
  onSaved?: SavedHandler
}) {
  // With no sections yet, the product's own Description card is "description" — keep the names
  // of the two sets of controls apart.
  const what = sections ? 'description' : 'description sections'
  return (
    <EditableTab
      product={product}
      what={what}
      errorPrefixes={SECTIONS_ERRORS}
      onSaved={onSaved}
      header={(edit) =>
        // No sections yet: the card's own "Add sections" starts the edit, so no pencil above it.
        !sections && !edit.editing ? null : (
          <div className="flex min-h-8 items-center justify-end gap-1.5">
            {edit.editing && (
              <p className="text-text-muted mr-auto text-[0.82rem] font-medium">
                {sections ? 'Editing description' : 'Adding description sections'}
              </p>
            )}
            <SectionEditControls
              edit={edit}
              what={what}
              onIntent={preloadRichTextEditor}
            />
          </div>
        )
      }
      view={(edit) =>
        sections ? (
          <DescriptionAccordion {...sections} />
        ) : (
          <NoDescriptionSections onAdd={edit.start} />
        )
      }
      editor={(section) => (
        <div className={`${CARD} p-5`}>
          <DescriptionSectionsEditor {...section} />
        </div>
      )}
    />
  )
}

// --- Tags -----------------------------------------------------------------------

/**
 * "Tags" in the Product Specifications card, under its fields. Viewing, they are just
 * chips; they can only be added or removed while the card is being edited (the
 * `TagsEditor` box sits in the same form) and are saved with the card's ✓ Save.
 */
function TagsBlock({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="product-tags-heading" className="flex flex-col gap-2.5">
      <h3 id="product-tags-heading" className="text-[0.95rem] font-semibold">
        Tags
      </h3>
      {children}
    </section>
  )
}

/**
 * The product's tags. The ones that are **lock keys** (tags Lock Management uses to decide who can
 * see a locked product) carry a small lock and say so on hover; the other tags are plain.
 */
function TagsView({ tags, lockKeys }: { tags: string[]; lockKeys: ReadonlySet<string> }) {
  return tags.length > 0 ? (
    <ul className="border-border bg-bg flex flex-wrap gap-1.5 rounded-xl border p-2.5">
      {tags.map((tag) => {
        const isKey = lockKeys.has(tag.toLowerCase())
        return (
          <li
            key={tag}
            className={
              isKey
                ? `${TAG_CHIP} border-accent/30 bg-accent-tint text-accent inline-flex items-center gap-1.5`
                : TAG_CHIP
            }
            title={
              isKey
                ? 'A lock key: customers with this tag can see the locked products that use it.'
                : undefined
            }
          >
            {isKey && <LockIcon width={12} height={12} aria-hidden="true" />}
            {tag}
          </li>
        )
      })}
    </ul>
  ) : (
    <p className="border-border bg-bg text-text-muted rounded-xl border p-2.5 text-[0.85rem]">
      No tags yet.
    </p>
  )
}

// --- Collections -----------------------------------------------------------------

/** Shopify calls manually curated collections "custom"; the CRM shows them as "Manual". */
function collectionTypeLabel(type: string): string {
  return type.toLowerCase() === 'custom' ? 'Manual' : statusLabel(type)
}

/**
 * "Collections" in the Product Specifications card, under Tags and drawn the same way: a
 * heading and one bordered card of chips. Viewing, they are just chips; while the card is
 * edited (`editor` and `onRemove` given) each chip gets a ✕ and the add box sits under the
 * card. Unlike tags, a collection is added or removed at once, each after its own question,
 * not with the card's Save — a line says so.
 */
function CollectionsBlock({
  collections,
  message,
  editor,
}: {
  collections: ProductDetail['collections']
  /** What the backend said about a collection it just made. */
  message: string | null
  /** The unified collection editor; given only while the card is being edited. */
  editor?: ReactNode
}) {
  return (
    <section
      aria-labelledby="product-collections-heading"
      className="flex flex-col gap-2.5"
    >
      <h3 id="product-collections-heading" className="text-[0.95rem] font-semibold">
        Collections
      </h3>
      {message && <FormMessage tone="success">{message}</FormMessage>}
      {editor ? (
        editor
      ) : collections.length > 0 ? (
        <ul
          aria-label="Collections"
          className="border-border bg-bg flex flex-wrap gap-1.5 rounded-xl border p-2.5"
        >
          {collections.map((collection) => (
            <li
              key={collection.id}
              title={
                collection.collection_type
                  ? `${collectionTypeLabel(collection.collection_type)} collection · ${collection.handle}`
                  : collection.handle
              }
              className={`${TAG_CHIP} flex items-center gap-1`}
            >
              {collection.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-border bg-bg text-text-muted rounded-xl border p-2.5 text-[0.85rem]">
          This product isn&apos;t in any collection.
        </p>
      )}
    </section>
  )
}

// --- Variants ----------------------------------------------------------------

/** The options (Size · Small, Medium…) and then every variant in one table (see VariantCombinations). */
function VariantsView({
  product,
  onSaved,
  onNewVariant,
  onEditOptions,
}: {
  product: ProductDetail
  onSaved?: SavedHandler
  onNewVariant: () => void
  onEditOptions: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <VariantCombinations
        product={product}
        onSaved={onSaved}
        onNewVariant={onNewVariant}
        onEditOptions={onEditOptions}
      />
    </div>
  )
}

// --- Inventory ---------------------------------------------------------------

function InventoryView({
  product,
  onSaved,
}: {
  product: ProductDetail
  onSaved?: SavedHandler
}) {
  const withLevels = product.variants.filter(
    (variant) => variant.inventory_levels.length > 0,
  )
  if (withLevels.length === 0) {
    return (
      <Empty icon={BoxesIcon}>No inventory levels are tracked for this product.</Empty>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {withLevels.map((variant) => (
        <section key={variant.id}>
          <h3 className="mb-2 flex flex-wrap items-baseline gap-x-2 text-[0.9rem] font-semibold">
            {variant.title ?? 'Variant'}
            {variant.sku && (
              <span className="text-text-muted font-mono text-[0.78rem] font-normal">
                {variant.sku}
              </span>
            )}
          </h3>
          <TableWrap>
            <thead>
              <tr>
                <th className={TH}>Location</th>
                <th className={`${TH} text-right`}>Available</th>
                <th className={`${TH} text-right`}>On hand</th>
                <th className={`${TH} text-right`}>Committed</th>
                <th className={`${TH} text-right`}>Incoming</th>
                <th className={TH}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {variant.inventory_levels.map((level) => (
                <tr
                  key={level.location_shopify_id}
                  className="border-border even:bg-surface border-b last:border-b-0"
                >
                  <td className={TD}>
                    <LocationCell
                      product={product}
                      variant={variant}
                      level={level}
                      onSaved={onSaved}
                    />
                  </td>
                  <td className={`${TD} text-right`}>
                    <StockCell
                      product={product}
                      variant={variant}
                      level={level}
                      onSaved={onSaved}
                    />
                  </td>
                  <td className={`${TD} text-right`}>{num(level.on_hand)}</td>
                  <td className={`${TD} text-right`}>{num(level.committed)}</td>
                  <td className={`${TD} text-right`}>{num(level.incoming)}</td>
                  <td className={TD}>{date(level.shopify_updated_at) ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </section>
      ))}
    </div>
  )
}

/** "N locations" and the pencil (or Save / Discard) in one row above the stock tables. */
function InventoryHeader({
  product,
  edit,
}: {
  product: ProductDetail
  edit: SectionEdit
}) {
  const locations = product.variants.reduce(
    (sum, variant) => sum + variant.inventory_levels.length,
    0,
  )
  return (
    <div className="flex min-h-8 flex-wrap items-center gap-x-5 gap-y-2">
      <p className="text-[0.95rem] font-semibold">
        {edit.editing
          ? 'Editing inventory'
          : `${locations} ${locations === 1 ? 'location' : 'locations'}`}
      </p>
      {!edit.editing && locations > 0 && (
        <p className="text-text-muted hidden text-[0.78rem] md:block">
          Double-click an Available number to change it.
        </p>
      )}
      <div className="ml-auto flex items-center gap-1.5">
        <SectionEditControls edit={edit} what="inventory" />
      </div>
    </div>
  )
}

/**
 * The Inventory tab: the store's stock figures per variant and location, and a pencil that turns
 * the tab into the Inventory cards of the Variants editor (tracked, the Available quantity per
 * location, SKU, barcode, continue selling). It sends the same `variants` update.
 */
export function InventoryPanel({ product, onSaved }: TabProps) {
  return (
    <EditableTab
      product={product}
      what="inventory"
      errorPrefixes={VARIANT_ERRORS}
      onSaved={onSaved}
      header={(edit) => <InventoryHeader product={product} edit={edit} />}
      view={<InventoryView product={product} onSaved={onSaved} />}
      editor={(section) => <InventoryEditor {...section} />}
    />
  )
}

// --- Media -------------------------------------------------------

interface MediaTile {
  image: ProductImageData
  src: string
  alt: string
  width?: number
  height?: number
}

/**
 * The product's images as tiles (click one to open the lightbox). Each has a
 * Delete button, and files that were just added show as "processing" tiles until
 * the store has finished downloading them.
 */
function MediaView({
  product,
  pending,
  slow,
  local,
  localSlow,
  onRetryLocal,
  onRemoveLocal,
  pushFailure,
  onDismiss,
  onDelete,
  onSaved,
}: {
  product: ProductDetail
  pending: ProductMediaInput[]
  /** The store is taking longer than usual to finish the waiting files. */
  slow: boolean
  /** Files chosen from the computer that are not in the product yet (shown from their own previews). */
  local: LocalMediaItem[]
  /** The store is taking longer than usual to process the uploaded ones. */
  localSlow: boolean
  onRetryLocal: (item: LocalMediaItem) => void
  onRemoveLocal: (item: LocalMediaItem) => void
  /** Why the store's latest push failed, when it did. */
  pushFailure: string | null
  onDismiss: () => void
  onDelete: (image: ProductImageData, position: number) => void
  onSaved?: SavedHandler
}) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const altEditor = useImageAltSave(product, onSaved)
  const order = useMediaReorder(product, onSaved)
  // Only images with a safe (http/https) URL are shown; each keeps its own record for Delete.
  const tiles = useMemo<MediaTile[]>(
    () =>
      product.images.flatMap((image) => {
        const src = safeUrl(image.url)
        return src
          ? [
              {
                image,
                src,
                alt: image.alt_text ?? product.title,
                width: image.width ?? undefined,
                height: image.height ?? undefined,
              },
            ]
          : []
      }),
    [product.images, product.title],
  )
  // Every image belongs to the product; some are also the picture of one or more variants.
  const usedBy = (image: ProductImageData) =>
    product.variants
      .filter((variant) => variant.image_url && sameFile(variant.image_url, image.url))
      .map((variant) => variant.title ?? variant.display_name ?? 'Variant')
  const slides = useMemo(
    () => toSlides(product.images, product.title),
    [product.images, product.title],
  )

  if (tiles.length === 0 && pending.length === 0 && local.length === 0) {
    return <Empty icon={ImageIcon}>This product has no images.</Empty>
  }
  // An address that can never work (an SVG) is the likeliest reason a file never arrives.
  const addressProblem =
    pending.map((item) => svgImageWarning(item.url)).find((text) => text !== null) ?? null

  return (
    <>
      {localSlow && (
        <div
          role="status"
          className="bg-warning-bg text-text mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-[0.85rem]"
        >
          <p className="min-w-0 flex-1">
            Your files are uploaded, but the store is taking longer than usual to process
            them. They will appear here once it has them, and Sync products brings them in
            too.
            {pushFailure && (
              <span className="mt-1 block font-semibold">
                The store said: {pushFailure}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={() =>
              local.filter((item) => item.status === 'sent').forEach(onRemoveLocal)
            }
            className="text-accent cursor-pointer border-none bg-transparent p-0 text-[0.85rem] font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}
      {pending.length > 0 && slow && (
        <div
          role="status"
          className="bg-warning-bg text-text mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-[0.85rem]"
        >
          <p className="min-w-0 flex-1">
            The store is taking longer than usual to finish{' '}
            {pending.length === 1 ? 'this file' : 'these files'}. It only accepts a
            direct, public link to an image file (a web page link won&apos;t work). The
            image will appear here once the store has it, and Sync products brings it in
            too.
            {addressProblem && (
              <span className="mt-1 block font-semibold">{addressProblem}</span>
            )}
            {pushFailure && (
              <span className="mt-1 block font-semibold">
                The store said: {pushFailure}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={onDismiss}
            className="text-accent cursor-pointer border-none bg-transparent p-0 text-[0.85rem] font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}
      {order.movable && (
        <div className="mb-2.5 flex flex-col gap-1">
          <MediaOrderNote order={order} />
        </div>
      )}
      <div ref={order.container}>
        <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
          {tiles.map((tile, index) => (
            <li key={tile.image.id} className="flex flex-col">
              <div
                {...order.itemProps(tile.image.id)}
                className={`${CARD} relative overflow-hidden ${order.enabled ? 'cursor-grab' : ''} ${order.itemClass(tile.image.id)}`}
              >
                {index === 0 && order.movable && <MainImageMark />}
                <button
                  type="button"
                  {...order.keyProps(tile.image.id)}
                  onClick={() => setLightboxIndex(index)}
                  aria-label={`Open image ${index + 1} of ${tiles.length}`}
                  className="focus-visible:outline-accent block w-full cursor-zoom-in border-none bg-transparent p-0 focus-visible:outline-2"
                >
                  <ProductImage src={tile.src} alt={tile.alt} size="xl" />
                </button>
                <div className="absolute top-2 right-2">
                  <IconAction
                    label="Delete"
                    accessibleLabel={`Delete image ${index + 1}`}
                    icon={TrashIcon}
                    tone="danger"
                    onClick={() => onDelete(tile.image, index + 1)}
                  />
                </div>
                <p className="text-text-muted truncate px-2.5 pt-1.5 text-[0.7rem]">
                  {tile.width && tile.height ? `${tile.width} × ${tile.height}` : 'Image'}
                </p>
                <p
                  className="text-text truncate px-2.5 pb-1.5 text-[0.7rem] font-medium"
                  title={usedBy(tile.image).join(', ')}
                >
                  {usedBy(tile.image).length > 0
                    ? `Variant: ${usedBy(tile.image).join(', ')}`
                    : 'Product image'}
                </p>
              </div>
              {(tile.image.alt_text ?? '').trim() !== '' && (
                <AltCaption
                  product={product}
                  imageId={tile.image.id}
                  alt={(tile.image.alt_text ?? '').trim()}
                  position={index + 1}
                  editor={altEditor}
                />
              )}
            </li>
          ))}

          {pending.map((item, index) => (
            <li
              key={`pending-${item.url}-${index}`}
              aria-label="Processing"
              className={`${CARD} border-accent/40 relative overflow-hidden`}
            >
              <div className="relative">
                <ProductImage src={item.url} alt={item.alt ?? ''} size="xl" />
                <div className="bg-bg/70 absolute inset-0 flex flex-col items-center justify-center gap-2 backdrop-blur-[1px]">
                  <SpinnerIcon
                    width={22}
                    height={22}
                    className="text-accent animate-spin"
                  />
                  <span className="text-text text-[0.78rem] font-semibold">
                    Processing…
                  </span>
                </div>
              </div>
              <p className="text-text-muted truncate px-3 py-2 text-[0.75rem]">
                {slow ? 'Still waiting for the store' : 'Waiting for the store'}
              </p>
            </li>
          ))}

          {local.map((item) => (
            <LocalMediaTile
              key={`local-${item.key}`}
              item={item}
              slow={localSlow}
              onRetry={() => onRetryLocal(item)}
              onRemove={() => onRemoveLocal(item)}
            />
          ))}
        </ul>
      </div>

      <ProductLightbox
        slides={slides}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        altEditor={altEditor}
      />
    </>
  )
}

/**
 * One row above the tiles, like the Collections tab: how many images there are,
 * the pencil (alt text and order) and "Add media". While editing, the pencil
 * becomes Save / Discard.
 */
function MediaHeader({
  count,
  waiting,
  edit,
  onAdd,
}: {
  count: number
  /** Files sent to the store that are not in the product yet. */
  waiting: number
  edit: SectionEdit
  onAdd: () => void
}) {
  const waitingText = waiting > 0 ? `${waiting} processing` : ''
  const summary = edit.editing
    ? 'Editing media'
    : count === 0
      ? waitingText || 'No images'
      : `${count} ${count === 1 ? 'image' : 'images'}${waitingText ? ` · ${waitingText}` : ''}`

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="mr-auto text-[0.95rem] font-semibold">{summary}</p>
      <div className="flex items-center gap-1.5">
        <SectionEditControls edit={edit} what="media" />
        {!edit.editing && (
          <button
            type="button"
            onClick={onAdd}
            className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors"
          >
            <PlusIcon width={14} height={14} />
            Add media
          </button>
        )}
      </div>
    </div>
  )
}

// --- SEO & online store ---------------------------------------------------------

export function SeoPanel({
  product,
  onSaved,
}: {
  product: ProductDetail
  onSaved?: SavedHandler
}) {
  return (
    <EditableCard
      product={product}
      title="SEO & Online Store"
      count={5}
      icon={ExternalLinkIcon}
      what="search listing"
      errorPrefixes={SEO_ERRORS}
      onSaved={onSaved}
      view={
        <FieldGrid>
          {/* Each value has its own pencil (or double-click it); the card's pencil edits them all. */}
          <Field label="SEO title">
            <ProductTextCell product={product} field="seoTitle" onSaved={onSaved} />
          </Field>
          <Field label="SEO description">
            <ProductTextCell product={product} field="seoDescription" onSaved={onSaved} />
          </Field>
          <Field label="Template suffix">
            <ProductTextCell product={product} field="templateSuffix" onSaved={onSaved} />
          </Field>
          <Field label="Online store">
            <ExternalLink href={shopifyAdminProductUrl(product.shop, product.shopify_id)}>
              Open live page
            </ExternalLink>
          </Field>
          <Field label="Public store">
            <ExternalLink href={storefrontProductUrl(product.handle)}>
              Open public store
            </ExternalLink>
          </Field>
        </FieldGrid>
      }
      editor={(section) => (
        <div className="flex flex-col gap-4">
          <SeoEditor {...section} />
          {/* Shown on this card, so it is changed here too (also in Product Specifications). */}
          <TemplateSuffixField {...section} />
        </div>
      )}
    />
  )
}

// --- Metafields ------------------------------------------------------------------

interface MetafieldRow {
  /** "Whole product", or the variant it belongs to. */
  appliesTo: string
  namespace: string
  key: string
  type?: string | null | undefined
  value?: string | null | undefined
}

function getMetafieldRows(product: ProductDetail): MetafieldRow[] {
  return [
    ...product.metafields.map((field) => ({ appliesTo: 'Whole product', ...field })),
    ...product.variants.flatMap((variant) =>
      variant.metafields.map((field) => ({
        appliesTo: `Variant: ${variant.title ?? variant.sku ?? 'Variant'}`,
        ...field,
      })),
    ),
  ].filter((row) => !isCrmOnlyNamespace(row.namespace))
}

/** A metafield's value, laid out by what it is (see `formatMetafieldValue`). */
function MetafieldValue({ display }: { display: MetafieldDisplay }) {
  switch (display.kind) {
    case 'empty':
      return <span className="text-text-muted">Empty</span>
    case 'text':
      return <span className="break-words whitespace-pre-wrap">{display.text}</span>
    case 'list':
      return (
        <ul className="flex flex-wrap gap-1.5">
          {display.items.map((item, index) => (
            <li key={`${item}-${index}`} className={TAG_CHIP}>
              {item}
            </li>
          ))}
        </ul>
      )
    case 'link':
      return <ExternalLink href={display.href}>{display.text}</ExternalLink>
    case 'color':
      return (
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            style={{ backgroundColor: display.color }}
            className="border-border h-5 w-5 rounded-md border"
          />
          <span className="font-mono text-[0.8rem]">{display.color}</span>
        </span>
      )
    case 'pairs':
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[0.82rem]">
          {display.pairs.map(([label, value]) => (
            <Fragment key={label}>
              <dt className="text-text-muted">{label}</dt>
              <dd className="m-0 break-words">{value}</dd>
            </Fragment>
          ))}
        </dl>
      )
  }
}

/**
 * Metafields: each one's **key** and **value**, nothing else (the product's and each variant's).
 * The full value of structured data opens in a window, read out for people (never as JSON).
 */
function MetafieldsView({ product }: { product: ProductDetail }) {
  const rows = getMetafieldRows(product)
  const sections = readDescriptionSections(product)
  // The row whose full value is open in the window.
  const [viewing, setViewing] = useState<number | null>(null)
  const open = viewing === null ? null : (rows[viewing] ?? null)
  if (rows.length === 0) return <Empty icon={ListChecksIcon}>No metafields yet.</Empty>

  return (
    <div className="flex flex-col gap-4">
      <TableWrap>
        <thead>
          <tr>
            <th className={TH}>Key</th>
            <th className={TH}>Value</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isSections = row.namespace === APD_NAMESPACE && row.key === APD_KEY
            const formatted = formatMetafieldValue(row.type, row.value)
            // A number is shown exactly as it is saved (12345, not 12,345).
            const display: MetafieldDisplay =
              formatted.kind === 'text' && row.type?.startsWith('number_')
                ? { kind: 'text', text: row.value ?? formatted.text }
                : formatted
            const raw = rawMetafieldValue(row.type, row.value)
            // A heading names who the rows below belong to (the whole product, or a variant),
            // so the same key on several variants is never an unlabelled repeat.
            const startsGroup =
              index === 0 || rows[index - 1]?.appliesTo !== row.appliesTo
            return (
              <Fragment key={`${row.namespace}.${row.key}-${index}`}>
                {startsGroup && (
                  <tr className="bg-table-head/50 border-border border-b">
                    <th
                      colSpan={2}
                      scope="colgroup"
                      className="text-text px-3 py-2 text-left text-[0.8rem] font-bold"
                    >
                      {row.appliesTo}
                    </th>
                  </tr>
                )}
                <tr className="border-border even:bg-surface border-b align-top last:border-b-0">
                  <td className={`${TD} whitespace-normal`}>
                    <span className="font-semibold break-all">{row.key}</span>
                  </td>
                  <td className={`${TD} max-w-md min-w-56 whitespace-normal`}>
                    {isSections && sections ? (
                      <div className="flex flex-col gap-1.5">
                        <p>
                          {sections.sections.length}{' '}
                          {sections.sections.length === 1 ? 'section' : 'sections'}:{' '}
                          {sections.sections.map((section) => section.title).join(', ')}
                        </p>
                        <p className="text-text-muted text-[0.78rem] leading-snug">
                          Shown in the Description card on the Overview tab. The rest of
                          this detail is the description app&apos;s look (colours, fonts,
                          spacing).
                        </p>
                      </div>
                    ) : (
                      <MetafieldValue display={display} />
                    )}
                    {raw && (
                      <button
                        type="button"
                        aria-label={`View details of ${metafieldName(row.namespace, row.key)}`}
                        onClick={() => setViewing(index)}
                        className="text-accent hover:text-accent-hover mt-1.5 inline-flex cursor-pointer items-center border-none bg-transparent p-0 text-[0.78rem] font-semibold"
                      >
                        View details
                      </button>
                    )}
                  </td>
                </tr>
              </Fragment>
            )
          })}
        </tbody>
      </TableWrap>
      {open && (
        <MetafieldDetailsModal
          title={metafieldName(open.namespace, open.key)}
          appliesTo={open.appliesTo}
          kind={metafieldTypeLabel(open.type)}
          name={`${open.namespace}.${open.key}`}
          type={open.type}
          value={open.value}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  )
}

/** "N metafields" and the pencil (or Save / Discard) in one row above the table. */
function MetafieldsHeader({
  product,
  edit,
}: {
  product: ProductDetail
  edit: SectionEdit
}) {
  const count =
    product.metafields.length +
    product.variants.reduce((sum, variant) => sum + variant.metafields.length, 0)
  return (
    <div className="flex min-h-8 flex-wrap items-center gap-x-5 gap-y-2">
      <p className="text-[0.95rem] font-semibold">
        {edit.editing
          ? 'Editing metafields'
          : `${count} ${count === 1 ? 'metafield' : 'metafields'}`}
      </p>
      <div className="ml-auto flex items-center gap-1.5">
        <SectionEditControls edit={edit} what="metafields" />
      </div>
    </div>
  )
}

/** The Metafields tab: every detail in plain words, and a pencil to change, add or remove them. */
export function MetafieldsPanel({ product, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false)
  const store = useShopifyFields(product.shop?.key ?? undefined, adding)
  return (
    <>
      <EditableTab
        product={product}
        what="metafields"
        errorPrefixes={METAFIELD_ERRORS}
        onSaved={onSaved}
        header={(edit) => <MetafieldsHeader product={product} edit={edit} />}
        view={<MetafieldsView product={product} />}
        editor={(section) => <MetafieldsEditor {...section} />}
      />
      {adding ? (
        <CustomFieldForm
          idPrefix="product-custom-field"
          product={product}
          definitions={store.fields.product}
          onSaved={onSaved}
          onClose={() => setAdding(false)}
        />
      ) : (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="text-accent inline-flex h-8 cursor-pointer items-center gap-1.5 border-none bg-transparent px-0 text-[0.82rem] font-semibold hover:underline"
          >
            <PlusIcon width={15} height={15} />
            Add custom field
          </button>
        </div>
      )}
    </>
  )
}

// --- Editable tabs ----------------------------------------------------------------
// Each tab shows its read-only view; the pencil above it turns the tab into an
// editor in place (see EditableTab). Saving sends only what changed in that tab.

interface TabProps {
  product: ProductDetail
  onSaved?: SavedHandler
}

const HEADER_BUTTON =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors'

/**
 * The bar over the Variants tab for a product with no variants, which has no Variants card to hold
 * the buttons: **Add variant** and **Edit options**. (Otherwise the card has them.)
 */
function VariantsHeader({
  edit,
  onAdd,
}: {
  edit: SectionEdit
  /** Opens the New variant window. */
  onAdd: () => void
}) {
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2">
      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onAdd}
          className={`${HEADER_BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
        >
          <PlusIcon width={14} height={14} />
          Add variant
        </button>
        <button
          type="button"
          onClick={edit.start}
          className={`${HEADER_BUTTON} border-border bg-bg text-text hover:border-accent`}
        >
          <PencilIcon width={13} height={13} />
          Edit options
        </button>
      </div>
    </div>
  )
}

/**
 * The Variants tab. Viewing, it is the chosen variant's page (`VariantCombinations`); **Edit
 * options** turns the whole tab into the **Edit Variants page** (`VariantsEditPage`), which replaces
 * the tab and — through `onEditingChange` — the product's tab strip while it is open.
 */
export function VariantsPanel({
  product,
  onSaved,
  onEditingChange,
}: TabProps & {
  /** Tells the product page whether the Edit Variants page is open (it hides its tab strip). */
  onEditingChange?: (editing: boolean) => void
}) {
  // The New variant window (the Variants card's Add variant).
  const [adding, setAdding] = useState(false)
  const edit = useSectionEdit(product, { errorPrefixes: VARIANT_ERRORS, onSaved })
  const editing = edit.editing
  useEffect(() => {
    onEditingChange?.(editing)
    return () => onEditingChange?.(false)
  }, [editing, onEditingChange])

  return (
    <>
      {editing ? (
        <VariantsEditPage edit={edit} productTitle={product.title} />
      ) : (
        <div className="flex flex-col gap-4">
          {product.variants.length === 0 && (
            <VariantsHeader edit={edit} onAdd={() => setAdding(true)} />
          )}
          <VariantsView
            product={product}
            onSaved={onSaved}
            onNewVariant={() => setAdding(true)}
            onEditOptions={edit.start}
          />
        </div>
      )}
      {adding && (
        <AddVariantDialog
          product={product}
          onSaved={onSaved}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  )
}

export function MediaPanel({ product, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<{
    image: ProductImageData
    position: number
  } | null>(null)
  const media = usePendingMedia(product)
  const local = useLocalMedia(product)
  const localMedia = useAddLocalMedia()
  const target = {
    id: product.id,
    shop: product.shop?.key,
    // Files added by address are counted first when the store's copies start to arrive.
    baseline: product.images.length + media.pending.length,
  }
  // Only once the store is slow: ask what its latest push said, so the notice can give the reason.
  const pushes = useProductSyncHistory(product.id, product.shop?.key, {
    enabled: media.slow || local.slow,
  })
  const latestPush = pushes.items[0]
  const pushFailure =
    latestPush && classifySync(latestPush.status) === 'failed' && latestPush.error
      ? readableSyncError(latestPush.error)
      : null

  return (
    <>
      <EditableTab
        product={product}
        what="media"
        errorPrefixes={MEDIA_ERRORS}
        onSaved={onSaved}
        header={(edit) => (
          <MediaHeader
            count={product.images.length}
            waiting={
              media.pending.length +
              local.items.filter((item) => item.status !== 'failed').length
            }
            edit={edit}
            onAdd={() => setAdding(true)}
          />
        )}
        view={
          <MediaView
            product={product}
            pending={media.pending}
            slow={media.slow}
            local={local.items}
            localSlow={local.slow}
            onRetryLocal={(item) =>
              localMedia.retry(target, item, (result) => onSaved?.(result, product, {}))
            }
            onRemoveLocal={(item) => localMedia.remove(product.id, item)}
            pushFailure={pushFailure}
            onDismiss={media.dismiss}
            onDelete={(image, position) => setDeleting({ image, position })}
            onSaved={onSaved}
          />
        }
        editor={(section) => <MediaEditor {...section} />}
      />

      {adding && (
        <AddMediaDialog
          product={product}
          baseline={target.baseline}
          onClose={() => setAdding(false)}
          onSent={(result) => onSaved?.(result, product, {})}
        />
      )}

      {deleting && (
        <DeleteMediaDialog
          product={product}
          image={deleting.image}
          position={deleting.position}
          onClose={() => setDeleting(null)}
          onDone={(result) => {
            setDeleting(null)
            onSaved?.(result, product, {})
          }}
        />
      )}
    </>
  )
}
