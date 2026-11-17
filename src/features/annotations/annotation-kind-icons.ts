import {
  type LucideIcon,
  MessageCircleQuestionMarkIcon,
  RulerIcon,
  ScanSearchIcon,
  UserRoundIcon,
} from 'lucide-react'
import type { AnnotationKind } from '@/features/annotations/annotation-schema'

/**
 * Each kind's icon, shared by the map markers, legend, list and popup so they can never
 * drift apart. Kind is told by icon and colour together, never by colour alone.
 */
export const annotationKindIcons: Record<AnnotationKind, LucideIcon> = {
  measurement: RulerIcon,
  interpretation: ScanSearchIcon,
  'situated-knowledge': UserRoundIcon,
  speculation: MessageCircleQuestionMarkIcon,
}
