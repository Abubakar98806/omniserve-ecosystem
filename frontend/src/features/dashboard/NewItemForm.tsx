import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Select } from '../../components/ui/Select'
import { ApiError, api, type AuthContext } from '../../lib/api'
import type { Category, MenuItem } from '../../lib/types'

export function NewItemForm({ auth, categories, currency, onCreated }: { auth: AuthContext; categories: Category[]; currency: string; onCreated: (item: MenuItem) => void }) {
  const [categoryId, setCategoryId] = useState(categories[0].id)
  const [form, setForm] = useState({ name: '', description: '', price: '', prep_time_mins: '10', image_url: '' })

  const create = useMutation({
    mutationFn: () =>
      api.createMenuItem(auth, {
        category_id: categoryId,
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: Number(form.price),
        prep_time_mins: Number(form.prep_time_mins),
        image_url: form.image_url.trim() || null,
      }),
    onSuccess: ({ data }) => onCreated(data),
  })

  const error = create.error
  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
    error: error instanceof ApiError ? error.field(name) : undefined,
  })

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        create.mutate()
      }}
    >
      <div className="space-y-5 overflow-y-auto p-6">
        <h2 className="text-xl font-semibold text-slate-900">Add a menu item</h2>
        <Field label="Name" required autoFocus maxLength={120} {...bind('name')} />
        <Field label="Description" maxLength={500} hint="Shown under the name on your storefront." {...bind('description')} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Category</span>
          <Select className="w-full" value={categoryId} onChange={(event) => setCategoryId(Number(event.target.value))}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Price (${currency})`} type="number" required min={0} step={0.01} {...bind('price')} />
          <Field label="Prep time (minutes)" type="number" required min={1} step={1} {...bind('prep_time_mins')} />
        </div>
        <Field label="Photo URL" type="url" placeholder="https://" hint="Optional. A link to an image hosted online." {...bind('image_url')} />
        {error && !(error instanceof ApiError && error.status === 422) && <p className="text-sm text-rose-600">{error.message}</p>}
      </div>
      <div className="border-t border-slate-100 p-4">
        <Button type="submit" className="w-full" loading={create.isPending}>
          Add item
        </Button>
      </div>
    </form>
  )
}
