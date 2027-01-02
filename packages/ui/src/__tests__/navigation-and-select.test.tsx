import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Button,
  FilterBar,
  FormGrid,
  FormRowFull,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  TabBar,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toolbar,
} from '../index.js';

describe('Select, Tabs, Toolbar, FilterBar, TabBar, and FormGrid', () => {
  it('supports Radix Select keyboard opening, option selection, disabled state, and axe check', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div>
        <Select defaultValue="en">
          <SelectTrigger aria-label="Language">
            <SelectValue placeholder="Choose language" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Languages</SelectLabel>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="de">German</SelectItem>
              <SelectItem value="ja" disabled>
                Japanese
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select disabled>
          <SelectTrigger aria-label="Disabled select">
            <SelectValue placeholder="Locked" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">A</SelectItem>
          </SelectContent>
        </Select>
      </div>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Language' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('combobox', { name: 'Disabled select' })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    trigger.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    await user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => {
      expect(trigger).toHaveTextContent('German');
    });
  });

  it('supports SelectContent position="item-aligned" without axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Select defaultValue="a">
        <SelectTrigger aria-label="Tier">
          <SelectValue placeholder="Choose tier" />
        </SelectTrigger>
        <SelectContent position="item-aligned">
          <SelectItem value="a">Starter</SelectItem>
          <SelectItem value="b">Enterprise</SelectItem>
        </SelectContent>
      </Select>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Tier' });
    await user.click(trigger);
    await user.click(await screen.findByRole('option', { name: 'Enterprise' }));
    await waitFor(() => {
      expect(trigger).toHaveTextContent('Enterprise');
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches Radix Tabs with arrow keys and maintains aria-selected without axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Tabs defaultValue="general">
        <TabsList aria-label="Settings sections">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="billing" disabled>
            Billing
          </TabsTrigger>
        </TabsList>
        <TabsContent value="general">General settings panel</TabsContent>
        <TabsContent value="security">Security settings panel</TabsContent>
        <TabsContent value="billing">Billing settings panel</TabsContent>
      </Tabs>,
    );

    const generalTab = screen.getByRole('tab', { name: 'General' });
    const securityTab = screen.getByRole('tab', { name: 'Security' });
    expect(generalTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Billing' })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    generalTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(securityTab).toHaveFocus();
    expect(securityTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Security settings panel')).toBeInTheDocument();
  });

  it('renders Toolbar, FilterBar, TabBar with keyboard navigation, and FormGrid without axe violations', async () => {
    const user = userEvent.setup();

    function ShellDemo() {
      const [active, setActive] = React.useState('all');
      return (
        <div>
          <Toolbar>
            <FilterBar>
              <TabBar
                tabs={[
                  ['all', 'All'],
                  ['active', 'Active'],
                  ['archived', 'Archived'],
                ]}
                active={active}
                onSelect={setActive}
              />
            </FilterBar>
            <Button size="sm">Create</Button>
          </Toolbar>
          <FormGrid>
            <Label>
              First name
              <Input />
            </Label>
            <FormRowFull>
              <Label>
                Summary
                <Input />
              </Label>
            </FormRowFull>
          </FormGrid>
        </div>
      );
    }

    const { container } = render(<ShellDemo />);
    const allTab = screen.getByRole('tab', { name: 'All' });
    const activeTab = screen.getByRole('tab', { name: 'Active' });
    const archivedTab = screen.getByRole('tab', { name: 'Archived' });

    expect(allTab).toHaveAttribute('aria-selected', 'true');
    allTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(activeTab).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(archivedTab).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Home}');
    expect(allTab).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowLeft}');
    expect(archivedTab).toHaveAttribute('aria-selected', 'true');

    expect(await axe(container)).toHaveNoViolations();
  });
});
