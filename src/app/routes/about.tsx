import { createFileRoute } from '@tanstack/react-router'
import { PagePlaceholder } from '@/app/shell/PagePlaceholder'

export const Route = createFileRoute('/about')({
  component: AboutRoute,
})

function AboutRoute() {
  return (
    <PagePlaceholder title="About and methodology">
      What the project is, the four design questions, how each layer was sourced, and licences.
      Built in Step 8.
    </PagePlaceholder>
  )
}
