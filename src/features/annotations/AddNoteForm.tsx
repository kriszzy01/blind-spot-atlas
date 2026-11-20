import { zodResolver } from '@hookform/resolvers/zod'
import { MapPinIcon } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Button } from '@/design-system/components/ui/button'
import { Checkbox } from '@/design-system/components/ui/checkbox'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/design-system/components/ui/field'
import { Input } from '@/design-system/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/design-system/components/ui/radio-group'
import { Textarea } from '@/design-system/components/ui/textarea'
import { AnnotationKindSwatch } from '@/features/annotations/AnnotationKindSwatch'
import { type NoteFormValues, noteFormSchema } from '@/features/annotations/annotation-draft'
import {
  annotationKindLabels,
  readableLayerLabels,
  roughSizeLabels,
  speculationFramingLabels,
} from '@/features/annotations/annotation-format'
import {
  annotationKinds,
  readableLayerIds,
  roughSizes,
  speculationFramings,
} from '@/features/annotations/annotation-schema'
import type { NoteStart } from '@/features/annotations/annotation-ui-store'

/** One line per kind, so people can choose before they write. */
const kindHints = {
  measurement: 'Something you measured, and how.',
  interpretation: 'What you read in the layers on the map.',
  'situated-knowledge': 'What you know from being here.',
  speculation: 'A question, a what-if, or a proposal of what to observe.',
} as const

interface AddNoteFormProps {
  /** Where the note points; chosen with the crosshair, a map click or the right-click menu. */
  point: readonly [longitude: number, latitude: number]
  /** Back to the crosshair to choose another spot (what was typed is kept). */
  onMove: () => void
  onCancel: () => void
  onSave: (values: NoteFormValues) => void
  /**
   * Opened from "Flag a blind spot here" (the blind-spot box starts ticked) or "Propose an
   * observation here" (a speculation framed as a proposal).
   */
  startsAs?: NoteStart
}

/**
 * The add-note form: kind first, then the field that keeps that kind honest, then the note
 * itself, its rough size and the author's name. Validated with the same rules as stored
 * notes; on an invalid submit, focus moves to the first field with an error.
 */
export function AddNoteForm({
  point,
  onMove,
  onCancel,
  onSave,
  startsAs = 'note',
}: AddNoteFormProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const {
    control,
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<NoteFormValues>({
    resolver: zodResolver(noteFormSchema),
    defaultValues: {
      title: '',
      text: '',
      creatorName: '',
      roughSize: 'spot',
      methodOrSource: '',
      layersRead: [],
      relationshipToPlace: '',
      observationMethod: '',
      isBlindSpot: false,
    },
    // Radio groups and checkboxes aren't plain inputs, so focus is moved by hand below.
    shouldFocusError: false,
  })
  const chosenKind = watch('kind')
  const isProposal = chosenKind === 'speculation' && watch('framing') === 'proposal'
  // The form stays open when a new spot is chosen, so a later menu choice ("Flag a blind
  // spot here", "Propose an observation here") applies here rather than through the
  // starting values. Neither clears what was already chosen.
  useEffect(() => {
    if (startsAs === 'blind-spot') setValue('isBlindSpot', true)
    if (startsAs === 'proposal') {
      setValue('kind', 'speculation')
      setValue('framing', 'proposal')
    }
  }, [startsAs, setValue])
  const fieldId = (name: string) => `${formId}-${name}`
  const errorId = (name: string) => `${formId}-${name}-error`

  const focusFirstError = () => {
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    })
  }

  return (
    <form
      ref={formRef}
      aria-label="Add a note"
      noValidate
      onSubmit={handleSubmit(onSave, focusFirstError)}
      className="space-y-5"
    >
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
        <MapPinIcon aria-hidden="true" className="size-3.5" />
        {point[1].toFixed(5)}, {point[0].toFixed(5)}
        <Button type="button" variant="link" size="xs" onClick={onMove} className="h-auto px-1">
          Move
        </Button>
      </p>

      <Controller
        control={control}
        name="kind"
        render={({ field, fieldState }) => (
          <FieldSet data-invalid={fieldState.invalid || undefined}>
            <FieldLegend variant="label">What kind of note is this?</FieldLegend>
            <RadioGroup
              value={field.value ?? null}
              onValueChange={field.onChange}
              required
              aria-describedby={fieldState.error ? errorId('kind') : undefined}
            >
              {annotationKinds.map((kind) => (
                <FieldLabel key={kind} htmlFor={fieldId(`kind-${kind}`)}>
                  <Field orientation="horizontal">
                    <RadioGroupItem
                      id={fieldId(`kind-${kind}`)}
                      value={kind}
                      aria-invalid={fieldState.invalid || undefined}
                    />
                    <AnnotationKindSwatch kind={kind} />
                    <FieldContent>
                      <FieldTitle>{annotationKindLabels[kind]}</FieldTitle>
                      <FieldDescription>{kindHints[kind]}</FieldDescription>
                    </FieldContent>
                  </Field>
                </FieldLabel>
              ))}
            </RadioGroup>
            <FieldError id={errorId('kind')} errors={[fieldState.error]} />
          </FieldSet>
        )}
      />

      {chosenKind ? (
        <FieldGroup>
          {chosenKind === 'measurement' ? (
            <Field data-invalid={errors.methodOrSource ? true : undefined}>
              <FieldLabel htmlFor={fieldId('methodOrSource')}>Method or source</FieldLabel>
              <Input
                id={fieldId('methodOrSource')}
                required
                aria-invalid={errors.methodOrSource ? true : undefined}
                aria-describedby={errors.methodOrSource ? errorId('methodOrSource') : undefined}
                {...register('methodOrSource')}
              />
              <FieldError id={errorId('methodOrSource')} errors={[errors.methodOrSource]} />
            </Field>
          ) : null}

          {chosenKind === 'interpretation' ? (
            <Controller
              control={control}
              name="layersRead"
              render={({ field, fieldState }) => (
                <FieldSet data-invalid={fieldState.invalid || undefined}>
                  <FieldLegend variant="label">Layers this reading is based on</FieldLegend>
                  <FieldGroup data-slot="checkbox-group" className="gap-2">
                    {readableLayerIds.map((layerId) => (
                      <Field key={layerId} orientation="horizontal">
                        <Checkbox
                          id={fieldId(`layer-${layerId}`)}
                          checked={field.value.includes(layerId)}
                          onCheckedChange={(isChecked) =>
                            field.onChange(
                              isChecked
                                ? [...field.value, layerId]
                                : field.value.filter((chosenLayer) => chosenLayer !== layerId),
                            )
                          }
                          aria-invalid={fieldState.invalid || undefined}
                          aria-describedby={fieldState.error ? errorId('layersRead') : undefined}
                        />
                        <FieldLabel htmlFor={fieldId(`layer-${layerId}`)} className="font-normal">
                          {readableLayerLabels[layerId]}
                        </FieldLabel>
                      </Field>
                    ))}
                  </FieldGroup>
                  <FieldError id={errorId('layersRead')} errors={[fieldState.error]} />
                </FieldSet>
              )}
            />
          ) : null}

          {chosenKind === 'situated-knowledge' ? (
            <Field data-invalid={errors.relationshipToPlace ? true : undefined}>
              <FieldLabel htmlFor={fieldId('relationshipToPlace')}>
                Your relationship to the place
              </FieldLabel>
              <Input
                id={fieldId('relationshipToPlace')}
                required
                aria-invalid={errors.relationshipToPlace ? true : undefined}
                aria-describedby={
                  errors.relationshipToPlace ? errorId('relationshipToPlace') : undefined
                }
                {...register('relationshipToPlace')}
              />
              <FieldDescription>For example: you live, work or garden nearby.</FieldDescription>
              <FieldError
                id={errorId('relationshipToPlace')}
                errors={[errors.relationshipToPlace]}
              />
            </Field>
          ) : null}

          {chosenKind === 'speculation' ? (
            <Controller
              control={control}
              name="framing"
              render={({ field, fieldState }) => (
                <FieldSet data-invalid={fieldState.invalid || undefined}>
                  <FieldLegend variant="label">
                    Is it a question, a what-if or a proposal?
                  </FieldLegend>
                  <RadioGroup
                    value={field.value ?? null}
                    onValueChange={field.onChange}
                    required
                    aria-describedby={fieldState.error ? errorId('framing') : undefined}
                  >
                    {speculationFramings.map((framing) => (
                      <Field key={framing} orientation="horizontal">
                        <RadioGroupItem
                          id={fieldId(`framing-${framing}`)}
                          value={framing}
                          aria-invalid={fieldState.invalid || undefined}
                        />
                        <FieldLabel htmlFor={fieldId(`framing-${framing}`)} className="font-normal">
                          {speculationFramingLabels[framing]}
                        </FieldLabel>
                      </Field>
                    ))}
                  </RadioGroup>
                  <FieldError id={errorId('framing')} errors={[fieldState.error]} />
                </FieldSet>
              )}
            />
          ) : null}

          {isProposal ? (
            <Field data-invalid={errors.observationMethod ? true : undefined}>
              <FieldLabel htmlFor={fieldId('observationMethod')}>
                How could it be observed?
              </FieldLabel>
              <Input
                id={fieldId('observationMethod')}
                required
                aria-invalid={errors.observationMethod ? true : undefined}
                aria-describedby={`${fieldId('observationMethod')}-note${errors.observationMethod ? ` ${errorId('observationMethod')}` : ''}`}
                {...register('observationMethod')}
              />
              <FieldDescription id={`${fieldId('observationMethod')}-note`}>
                For example: an air sensor, an insect survey, a satellite that passes daily.
              </FieldDescription>
              <FieldError id={errorId('observationMethod')} errors={[errors.observationMethod]} />
            </Field>
          ) : null}

          <Field data-invalid={errors.title ? true : undefined}>
            <FieldLabel htmlFor={fieldId('title')}>
              {isProposal ? 'What should be observed?' : 'Title'}
            </FieldLabel>
            <Input
              id={fieldId('title')}
              required
              aria-invalid={errors.title ? true : undefined}
              aria-describedby={errors.title ? errorId('title') : undefined}
              {...register('title')}
            />
            <FieldError id={errorId('title')} errors={[errors.title]} />
          </Field>

          <Field data-invalid={errors.text ? true : undefined}>
            <FieldLabel htmlFor={fieldId('text')}>
              {isProposal ? 'Why here? What gap would it fill?' : 'Note'}
            </FieldLabel>
            <Textarea
              id={fieldId('text')}
              rows={4}
              required
              aria-invalid={errors.text ? true : undefined}
              aria-describedby={errors.text ? errorId('text') : undefined}
              {...register('text')}
            />
            <FieldError id={errorId('text')} errors={[errors.text]} />
          </Field>

          <Controller
            control={control}
            name="roughSize"
            render={({ field }) => (
              <FieldSet>
                <FieldLegend variant="label">Roughly how big?</FieldLegend>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex flex-wrap gap-x-5 gap-y-2"
                >
                  {roughSizes.map((roughSize) => (
                    <Field key={roughSize} orientation="horizontal" className="w-auto">
                      <RadioGroupItem id={fieldId(`size-${roughSize}`)} value={roughSize} />
                      <FieldLabel htmlFor={fieldId(`size-${roughSize}`)} className="font-normal">
                        {roughSizeLabels[roughSize].replace(' across', '')}
                      </FieldLabel>
                    </Field>
                  ))}
                </RadioGroup>
              </FieldSet>
            )}
          />

          <Controller
            control={control}
            name="isBlindSpot"
            render={({ field }) => (
              <Field orientation="horizontal">
                <Checkbox
                  id={fieldId('isBlindSpot')}
                  checked={field.value}
                  onCheckedChange={(isChecked) => field.onChange(isChecked === true)}
                  aria-describedby={`${fieldId('isBlindSpot')}-note`}
                />
                <FieldContent>
                  <FieldLabel htmlFor={fieldId('isBlindSpot')}>This is a blind spot</FieldLabel>
                  <FieldDescription id={`${fieldId('isBlindSpot')}-note`}>
                    Something the layers here don't show, or can't. It keeps its kind: a resident's
                    knowledge stays local knowledge.
                  </FieldDescription>
                </FieldContent>
              </Field>
            )}
          />

          <Field data-invalid={errors.creatorName ? true : undefined}>
            <FieldLabel htmlFor={fieldId('creatorName')}>Your name</FieldLabel>
            <Input
              id={fieldId('creatorName')}
              autoComplete="name"
              required
              aria-invalid={errors.creatorName ? true : undefined}
              aria-describedby={`${fieldId('creatorName')}-note${errors.creatorName ? ` ${errorId('creatorName')}` : ''}`}
              {...register('creatorName')}
            />
            <FieldDescription id={`${fieldId('creatorName')}-note`}>
              Shown with the note. Notes stay on this device in this demo.
            </FieldDescription>
            <FieldError id={errorId('creatorName')} errors={[errors.creatorName]} />
          </Field>
        </FieldGroup>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit">Save note</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
