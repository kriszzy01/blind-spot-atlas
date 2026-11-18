import { DownloadIcon } from 'lucide-react'
import { Button } from '@/design-system/components/ui/button'
import type { Annotation } from '@/features/annotations/annotation-schema'
import { toWebAnnotationCollection } from '@/features/annotations/web-annotation'
import { formatFileDate } from '@/features/layers/scene-format'

/** The JSON-LD media type with the Web Annotation profile, as the W3C protocol names it. */
const WEB_ANNOTATION_MEDIA_TYPE = 'application/ld+json;profile="http://www.w3.org/ns/anno.jsonld"'

interface DownloadNotesButtonProps {
  /** The notes shown on this device (examples not deleted here, plus this device's own). */
  annotations: readonly Annotation[]
}

/**
 * Saves every note as a W3C Web Annotation collection, so the notes can leave this device
 * (the demo has no backend) and open in tools such as Recogito.
 */
export function DownloadNotesButton({ annotations }: DownloadNotesButtonProps) {
  const handleDownload = () => {
    const collection = toWebAnnotationCollection(annotations)
    const file = new Blob([JSON.stringify(collection, null, 2)], {
      type: WEB_ANNOTATION_MEDIA_TYPE,
    })
    const fileUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = fileUrl
    link.download = `blind-spot-atlas-notes-${formatFileDate(new Date())}.jsonld`
    link.click()
    URL.revokeObjectURL(fileUrl)
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={annotations.length === 0}
      onClick={handleDownload}
    >
      <DownloadIcon aria-hidden="true" />
      Download notes
    </Button>
  )
}
