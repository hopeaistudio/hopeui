// SPDX-License-Identifier: MIT

export { cn } from './lib/utils.js';
export { resolveRenderProps } from './lib/render-bridge.js';
export type { PolymorphicProps, ResolvedRenderProps } from './lib/render-bridge.js';

export { enUS, formatMessage, mergeMessages } from './i18n/messages.js';
export type { DeepPartial, HopeMessages } from './i18n/messages.js';

export { HopeProvider, useHope } from './provider.js';
export type {
  HopeContextValue,
  HopeProviderProps,
  RouterAdapter,
  RouterLinkProps,
  UseHopeOptions,
} from './provider.js';

export { Badge, badgeVariants } from './components/ui/badge.js';
export type { BadgeProps } from './components/ui/badge.js';

export { Button, buttonVariants } from './components/ui/button.js';
export type { ButtonProps } from './components/ui/button.js';

export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './components/ui/card.js';
export type { CardProps } from './components/ui/card.js';

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './components/ui/dialog.js';
export type {
  DialogCloseProps,
  DialogContentProps,
  DialogProps,
  DialogTriggerProps,
} from './components/ui/dialog.js';

export { Input, NativeSelect, Textarea } from './components/ui/input.js';
export { Label } from './components/ui/label.js';

export { Switch } from './components/ui/switch.js';
export type { SwitchProps } from './components/ui/switch.js';

export {
  Table,
  TableScroll,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useTableColumnState,
} from './components/ui/table.js';
export type { TableProps, TableScrollProps, TDProps, THProps } from './components/ui/table.js';

export {
  COLUMNS_STORAGE_KEY,
  MOBILE_QUERY,
  defaultMobileHidden,
  readHiddenColumns,
  useIsMobile,
  useTableColumns,
} from './components/ui/table-columns.js';
export type {
  ColumnSpec,
  ColumnState,
  UseTableColumnsOptions,
} from './components/ui/table-columns.js';

export { ColumnChooser } from './components/ui/column-chooser.js';
export type { ColumnChooserLabels, ColumnChooserProps } from './components/ui/column-chooser.js';

export { DataTable } from './components/shell/DataTable.js';
export type { ColumnDef, DataTableProps } from './components/shell/DataTable.js';

export { FormGrid, FormRowFull } from './components/shell/FormGrid.js';
export { FilterBar, TabBar, Toolbar } from './components/shell/Toolbar.js';
export type { TabBarProps } from './components/shell/Toolbar.js';

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './components/ui/select.js';
export type { SelectContentProps, SelectProps, SelectValueProps } from './components/ui/select.js';

export { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs.js';
export type { TabsProps, TabsTriggerProps } from './components/ui/tabs.js';

export {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './components/ui/tooltip.js';
export type {
  TooltipContentProps,
  TooltipProviderProps,
  TooltipTriggerProps,
} from './components/ui/tooltip.js';

export { Spinner, spinnerVariants } from './components/ui/spinner.js';
export type { SpinnerProps } from './components/ui/spinner.js';

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from './components/ui/drawer.js';
export type {
  DrawerCloseProps,
  DrawerContentProps,
  DrawerProps,
  DrawerTriggerProps,
} from './components/ui/drawer.js';

export { ConfirmDialog } from './components/ui/confirm-dialog.js';
export type { ConfirmDialogProps } from './components/ui/confirm-dialog.js';

export { Alert, AlertDescription, AlertTitle, alertVariants } from './components/ui/alert.js';
export type { AlertProps } from './components/ui/alert.js';

export { Progress, progressIndicatorVariants } from './components/ui/progress.js';
export type { ProgressProps } from './components/ui/progress.js';

export { Skeleton } from './components/ui/skeleton.js';
export type { SkeletonProps } from './components/ui/skeleton.js';

export {
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  Toaster,
  ToastProvider,
  ToastTitle,
  toastVariants,
  useToast,
} from './components/ui/toast.js';
export type {
  ToastActionConfig,
  ToastActionProps,
  ToastCloseProps,
  ToastOptions,
  ToastProps,
  ToastProviderProps,
  ToastRecord,
  ToasterProps,
  ToastVariant,
} from './components/ui/toast.js';

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuGroupLabel,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu.js';
export type {
  DropdownMenuCheckboxItemProps,
  DropdownMenuContentProps,
  DropdownMenuGroupLabelProps,
  DropdownMenuGroupProps,
  DropdownMenuItemProps,
  DropdownMenuLabelProps,
  DropdownMenuProps,
  DropdownMenuRadioGroupProps,
  DropdownMenuRadioItemProps,
  DropdownMenuSeparatorProps,
  DropdownMenuSubContentProps,
  DropdownMenuSubProps,
  DropdownMenuSubTriggerProps,
  DropdownMenuTriggerProps,
} from './components/ui/dropdown-menu.js';

export {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from './components/ui/popover.js';
export type {
  PopoverCloseProps,
  PopoverContentProps,
  PopoverDescriptionProps,
  PopoverProps,
  PopoverTitleProps,
  PopoverTriggerProps,
} from './components/ui/popover.js';

export { HoverCard, HoverCardContent, HoverCardTrigger } from './components/ui/hover-card.js';
export type {
  HoverCardContentProps,
  HoverCardProps,
  HoverCardTriggerProps,
} from './components/ui/hover-card.js';

export { CommandPalette } from './components/ui/command-palette.js';
export type {
  CommandPaletteGroup,
  CommandPaletteItem,
  CommandPaletteProps,
} from './components/ui/command-palette.js';

export {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from './components/ui/accordion.js';
export type {
  AccordionContentProps,
  AccordionItemProps,
  AccordionProps,
  AccordionTriggerProps,
} from './components/ui/accordion.js';

export {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './components/ui/collapsible.js';
export type {
  CollapsibleContentProps,
  CollapsibleProps,
  CollapsibleTriggerProps,
} from './components/ui/collapsible.js';

export { ThemeSwitcher } from './components/ui/theme-switcher.js';
export type { ThemeSwitcherProps } from './components/ui/theme-switcher.js';

export { LocaleSwitcher } from './components/ui/locale-switcher.js';
export type { LocaleOption, LocaleSwitcherProps } from './components/ui/locale-switcher.js';

export { Checkbox } from './components/ui/checkbox.js';
export type { CheckboxProps } from './components/ui/checkbox.js';

export { RadioGroup, RadioGroupItem } from './components/ui/radio-group.js';
export type { RadioGroupItemProps, RadioGroupProps } from './components/ui/radio-group.js';

export { Combobox } from './components/ui/combobox.js';
export type { ComboboxOption, ComboboxProps } from './components/ui/combobox.js';

export { DatePicker, DateRangePicker } from './components/ui/date-picker.js';
export type {
  DatePickerProps,
  DateRange,
  DateRangePickerProps,
} from './components/ui/date-picker.js';

export { NumberInput } from './components/ui/number-input.js';
export type { NumberInputProps } from './components/ui/number-input.js';

export { OTPInput } from './components/ui/otp-input.js';
export type { OTPInputProps } from './components/ui/otp-input.js';

export { PasswordInput } from './components/ui/password-input.js';
export type { PasswordInputProps } from './components/ui/password-input.js';

export { Slider } from './components/ui/slider.js';
export type { SliderProps } from './components/ui/slider.js';

export { SegmentedControl } from './components/ui/segmented-control.js';
export type {
  SegmentedControlItem,
  SegmentedControlProps,
} from './components/ui/segmented-control.js';

export {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
} from './components/ui/field.js';
export type {
  FieldControlProps,
  FieldDescriptionProps,
  FieldErrorProps,
  FieldLabelProps,
  FieldProps,
} from './components/ui/field.js';

export { Breadcrumb } from './components/ui/breadcrumb.js';
export type { BreadcrumbItem, BreadcrumbProps } from './components/ui/breadcrumb.js';

export { Pagination } from './components/ui/pagination.js';
export type { PaginationProps } from './components/ui/pagination.js';

export { CursorPagination } from './components/ui/cursor-pagination.js';
export type { CursorPaginationProps } from './components/ui/cursor-pagination.js';

export { SkipLink } from './components/ui/skip-link.js';
export type { SkipLinkProps } from './components/ui/skip-link.js';

export { Avatar, AvatarFallback, AvatarImage, avatarVariants } from './components/ui/avatar.js';
export type { AvatarProps } from './components/ui/avatar.js';

export { ScrollArea, ScrollAreaScrollbar } from './components/ui/scroll-area.js';
export type { ScrollAreaProps } from './components/ui/scroll-area.js';

export { Separator } from './components/ui/separator.js';
export type { SeparatorProps } from './components/ui/separator.js';

export { EmptyState } from './components/ui/empty-state.js';
export type { EmptyStateProps } from './components/ui/empty-state.js';

export { Banner, bannerVariants } from './components/ui/banner.js';
export type { BannerProps } from './components/ui/banner.js';

export { StatusPill, statusPillVariants } from './components/ui/status-pill.js';
export type { StatusPillProps } from './components/ui/status-pill.js';

export { CopyButton } from './components/ui/copy-button.js';
export type { CopyButtonProps } from './components/ui/copy-button.js';

export {
  Code,
  Heading,
  headingVariants,
  Kbd,
  Text,
  textVariants,
} from './components/ui/typography.js';
export type { CodeProps, HeadingProps, KbdProps, TextProps } from './components/ui/typography.js';
