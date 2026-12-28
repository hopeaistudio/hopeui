# @hopeui/ui

Accessible React 19 UI primitives and layout shells built on Radix UI, Class Variance Authority (CVA), and Tailwind CSS v4.

## Installation

```bash
npm install @hopeui/tokens@^0.1.0 @hopeui/ui@^0.1.0
```

## CSS Setup

Import stylesheets in the following order in your application CSS entry:

```css
@import 'tailwindcss';
@import '@hopeui/tokens/tokens.css';
@import '@hopeui/tokens/tailwind.css';
@import '@hopeui/ui/styles.css';
```

`@hopeui/ui/styles.css` lives at the package root and registers `@source './dist';` (excluding `.map` and `.d.ts` files) so Tailwind CSS v4 discovers all utility classes used inside `@hopeui/ui`.

## Exports

- **Utility**: `cn`
- **Primitives**: `Button`, `buttonVariants`, `Badge`, `badgeVariants`, `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Dialog`, `DialogTrigger`, `DialogClose`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `Input`, `NativeSelect`, `Textarea`, `Label`, `Switch`, `Table`, `TableScroll`, `THead`, `TBody`, `TR`, `TH`, `TD`, `useTableColumnState`, `useTableColumns`, `useIsMobile`, `readHiddenColumns`, `defaultMobileHidden`, `COLUMNS_STORAGE_KEY`, `MOBILE_QUERY`, `ColumnChooser`
- **Shells**: `DataTable`, `FormGrid`, `FormRowFull`, `Toolbar`, `FilterBar`, `TabBar`
- **Extended Primitives**: `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`, `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`, `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`, `Spinner`, `Drawer`, `DrawerTrigger`, `DrawerClose`, `DrawerContent`, `DrawerHeader`, `DrawerFooter`, `DrawerTitle`, `DrawerDescription`, `ConfirmDialog`, `Alert`, `AlertTitle`, `AlertDescription`, `Progress`, `Skeleton`, `ToastProvider`, `Toaster`, `useToast`, `Toast`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`

## License

MIT. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
