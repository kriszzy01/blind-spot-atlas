import { createFileRoute } from '@tanstack/react-router'
import { ReviewQueue } from '@/features/review/ReviewQueue'

export const Route = createFileRoute('/review')({
  component: ReviewQueue,
})
