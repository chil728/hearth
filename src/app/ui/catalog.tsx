"use client";

import { useMemo, useRef, useState } from "react";
import {
  AppShell,
  Button,
  EmptyState,
  Grid,
  PageHeader,
  Preview,
  SearchField,
  SegmentedControl,
  type Size,
  Stack,
  Text,
  type Theme,
  ThemeSwitch,
  useToast,
} from "@/components/ui";
import { rememberAppearance, rememberDisplay } from "@/features/workspace/appearance";
import { categories } from "./examples";

const sizes = [
  { label: "小", value: "sm" },
  { label: "中", value: "md" },
  { label: "大", value: "lg" },
] as const;

export function Catalog({
  category,
  initialSize,
  initialTheme,
}: {
  category?: string;
  initialSize: Size;
  initialTheme: Theme;
}) {
  const [size, setSize] = useState<Size>(initialSize);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const searchField = useRef<{ focus: () => void }>(null);
  const [search, setSearch] = useState("");
  const { notify, toast } = useToast();
  const groups = useMemo(
    () => categories({ size, theme, setTheme, notify }),
    [size, theme, notify],
  );
  const current = groups.find((group) => group.id === category) ?? groups[0];
  const items = groups.map((group) => ({
    href: group.href,
    label: group.title,
    icon: group.icon,
    count: group.examples.length,
  }));

  const query = search.trim().toLowerCase();
  const examples = query
    ? groups.flatMap((group) =>
        group.examples.filter((example) =>
          [example.title, example.name, group.title].some((term) =>
            term.toLowerCase().includes(query),
          ),
        ),
      )
    : current.examples;
  const adjustable = examples.some((example) => example.sample.includes("$size"));

  return (
    <AppShell
      title="UI 元件庫"
      navLabel="元件分類"
      items={items}
      current={query ? undefined : current.href}
      onNavigate={() => setSearch("")}
      search={<SearchField ref={searchField} label="搜尋元件" value={search} onChange={setSearch} shortcut />}
      actions={
        <ThemeSwitch
          value={theme}
          onChange={(next) => {
            setTheme(next);
            rememberAppearance(next);
          }}
        />
      }
    >
      <Stack gap={24}>
        <PageHeader
          title={query ? "搜尋結果" : current.title}
          actions={
            adjustable && (
              <Stack direction="row" gap={12}>
                <Text small muted>
                  預覽尺寸
                </Text>
                <SegmentedControl
                  label="預覽尺寸"
                  size="sm"
                  options={sizes}
                  value={size}
                  onChange={(next) => {
                    setSize(next);
                    rememberDisplay("preview", next);
                  }}
                />
              </Stack>
            )
          }
        />
        {examples.length ? (
          <Grid gap={12}>
            {examples.map(({ name, sample, ...example }) => (
              <Preview
                key={`${name}-${example.title}`}
                name={name}
                sample={sample.replaceAll("$size", size)}
                {...example}
              />
            ))}
          </Grid>
        ) : (
          <EmptyState
            icon="search"
            title="找不到符合的元件"
            message="試試元件名稱或分類，例如「按鈕」或「表單」。"
            action={
              <Button variant="outline" onClick={() => {
                setSearch("");
                searchField.current?.focus();
              }}>
                清除搜尋
              </Button>
            }
          />
        )}
      </Stack>
      {toast}
    </AppShell>
  );
}
