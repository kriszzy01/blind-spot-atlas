import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/app/shell/PagePlaceholder'

export const Route = createFileRoute('/review')({
  component: ReviewRoute,
})

function ReviewRoute() {
  return (
    <PagePlaceholder title="Review queue">
      Proposed annotations with accept and contest actions. Review rules will be co-designed with
      LAS's community. Built in Step 8.
    </PagePlaceholder>
  )
}
