'use client'

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

function Tabs({ className, orientation = 'horizontal', ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn('group/tabs flex gap-2 data-horizontal:flex-col', className)}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  'group/tabs-list inline-flex w-fit items-center justify-center rounded-lg p-[3px] text-muted-foreground group-data-horizontal/tabs:h-8 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none',
  {
    variants: {
      variant: {
        default: 'bg-muted',
        line: 'gap-1 bg-transparent',
        // File dividers: square tabs sharing borders on a 1px baseline (see TabsTrigger).
        folder:
          'w-full items-stretch gap-0 rounded-none border-b border-border bg-transparent p-0 group-data-horizontal/tabs:h-10',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function TabsList({
  className,
  variant = 'default',
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 transition-all group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        'group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-active:bg-transparent dark:group-data-[variant=line]/tabs-list:data-active:border-transparent dark:group-data-[variant=line]/tabs-list:data-active:bg-transparent',
        'data-active:bg-background data-active:text-foreground dark:data-active:border-input dark:data-active:bg-input/30 dark:data-active:text-foreground',
        // Folder: square, shared borders (top and left; the last tab closes the right). The
        // active tab drops 1px over the baseline and paints its own bottom border in the
        // background colour, so it opens into the content; inactive tabs recede to muted
        // (their text stays at 75% foreground: muted-foreground on muted fails AA).
        'group-data-[variant=folder]/tabs-list:h-auto group-data-[variant=folder]/tabs-list:rounded-none group-data-[variant=folder]/tabs-list:border-r-0 group-data-[variant=folder]/tabs-list:border-b-0 group-data-[variant=folder]/tabs-list:border-border group-data-[variant=folder]/tabs-list:bg-muted group-data-[variant=folder]/tabs-list:px-3 group-data-[variant=folder]/tabs-list:py-0 group-data-[variant=folder]/tabs-list:leading-[1.3] group-data-[variant=folder]/tabs-list:font-normal group-data-[variant=folder]/tabs-list:text-foreground/75 dark:group-data-[variant=folder]/tabs-list:text-foreground/75 group-data-[variant=folder]/tabs-list:last:border-r',
        'group-data-[variant=folder]/tabs-list:hover:not-data-active:bg-foreground/6 group-data-[variant=folder]/tabs-list:focus-visible:border-border group-data-[variant=folder]/tabs-list:focus-visible:ring-2 group-data-[variant=folder]/tabs-list:focus-visible:ring-ring group-data-[variant=folder]/tabs-list:focus-visible:ring-inset group-data-[variant=folder]/tabs-list:focus-visible:outline-none',
        'group-data-[variant=folder]/tabs-list:data-active:-mb-px group-data-[variant=folder]/tabs-list:data-active:border-b group-data-[variant=folder]/tabs-list:data-active:border-b-background group-data-[variant=folder]/tabs-list:data-active:bg-background group-data-[variant=folder]/tabs-list:data-active:text-foreground group-data-[variant=folder]/tabs-list:data-active:shadow-none',
        'dark:group-data-[variant=folder]/tabs-list:data-active:border-border dark:group-data-[variant=folder]/tabs-list:data-active:border-b-background dark:group-data-[variant=folder]/tabs-list:data-active:bg-background dark:group-data-[variant=folder]/tabs-list:data-active:text-foreground',
        'after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-[-5px] group-data-horizontal/tabs:after:h-0.5 group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100',
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn('flex-1 text-sm outline-none', className)}
      {...props}
    />
  )
}

export { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants }
