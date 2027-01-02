import type { ReactNode } from "react";
import {
  Alert,
  FormActions,
  PageStatus,
  WorkspaceShell,
  AreaChart,
  AuthCardBlock,
  RadialChart,
  ChartBlock,
  ComparisonChartBlock,
  ScheduleTableBlock,
  SettingsBlock,
  SidebarInsetBlock,
  SidebarTooltipBlock,
  StatsBlock,
  ColumnChart,
  HorizontalBarChart,
  GroupedBarChart,
  StackedBarChart,
  DivergingBarChart,
  MultiLineChart,
  StepLineChart,
  StackedAreaChart,
  StepAreaChart,
  ComposedChart,
  Sparkline,
  PieChart,
  RadarChart,
  ScatterChart,
  RingChart,
  RadialGaugeChart,
  ColorPicker,
  DateRangePicker,
  NumberField,
  Slider,
  ComboBox,
  DesignGuide,
  AppShell,
  InsetShell,
  ModuleBoard,
  Avatar,
  AvatarGroup,
  Badge,
  Card,
  MiniChart,
  Tooltip,
  BarChart,
  BrandMark,
  HearthLandscape,
  Breadcrumbs,
  Button,
  Calendar,
  RangeCalendar,
  CalendarBlock,
  CalendarPreferenceEditor,
  CalendarWorkspace,
  DashboardBlock,
  HouseholdDashboard,
  FamilyWorkspace,
  SettingsWorkspace,
  Timeline,
  Checkbox,
  DataTable,
  DatePicker,
  DropdownMenu,
  TimePicker,
  Disclosure,
  DonutChart,
  EmptyState,
  Grid,
  Icon,
  type IconName,
  LandingHero,
  WelcomeScreen,
  LandingSection,
  type Notify,
  Popover,
  LineChart,
  Link,
  Loading,
  LoginScreen,
  Navbar,
  Page,
  PageHeader,
  Select,
  Sidebar,
  SiteFooter,
  SiteHeader,
  type Size,
  Stack,
  Switch,
  Tabs,
  Text,
  TextArea,
  type Theme,
  ThemeSwitch,
} from "@/components/ui";
import { demoLedger } from "@/features/overview/demo-ledger";
import {
  dayTypes,
  fullYearSplit,
  halfYearSplit,
  monthDeviation,
  quarters,
  weekends,
} from "./fixtures/weekends";
import {
  calendarCategories,
  initialSettingsAccountingPrefs,
  initialSettingsCalendarPrefs,
} from "@/features/workspace/defaults";
import { workspaceNavItems } from "@/features/workspace/navigation";
import {
  calendarParticipants,
  calendarUser,
  initialCalendarEvents,
} from "./fixtures/calendar";
import {
  initialSettingsHousehold,
  initialSettingsMembers,
  initialSettingsProfile,
  initialSettingsSessions,
} from "./fixtures/settings";
import {
  CardGallery,
  SkeletonExample,
  SystemOverviewExample,
  EmptyResults,
  Checklist,
  InteractiveTable,
  PackingList,
  Household,
  EditEvent,
  DialogExample,
  ConfirmExample,
  DrawerExample,
  NotificationListExample,
  PasswordStrengthExample,
  ChoiceListExample,
  WheelPickerExample,
  SetupWizardExample,
  IconButtons,
  PackingForm,
  Pages,
  Radios,
  Search,
  Segments,
  TextInput,
} from "./interactive";

type Example = {
  name:
    | keyof typeof import("@/components/ui")
    | "Typography"
    | "Palette"
    | "Spacing"
    | "Sizing"
    | "States"
    | "Interaction";
  title: string;
  sample: string;
  children: ReactNode;
  wide?: boolean;
  stretch?: boolean;
};

type Category = { id: string; title: string; icon: IconName; examples: Example[] };

const nav = [
  { href: "/ui", label: "基本元件", icon: "category-outline", count: 8 },
  { href: "/ui?category=forms", label: "表單輸入", icon: "article-outline", count: 17, shortcut: "F" },
  { href: "/ui?category=blocks", label: "組合區塊", icon: "layers-outline", badge: "更新", count: 16 },
] as const;

const people = [
  { name: "小安", src: "/ui/aidan.svg" },
  { name: "小晴", src: "/ui/luis.svg" },
  { name: "林家豪" },
];

const schedule = [
  {id:"park", date:"2026-12-13", time:"09:30", title:"河濱野餐", place:"河濱公園"},
  {id:"library", date:"2026-12-13", time:"15:00", title:"圖書館還書"},
  {id:"dinner", date:"2026-12-13", time:"18:30", title:"家庭聚餐", place:"家中餐廳"},
  {id:"walk", date:"2026-12-19", time:"10:00", title:"公園散步", place:"大安森林公園"},
  {id:"books", date:"2026-12-26", time:"14:00", title:"圖書館借書", place:"市立圖書館"},
];

const dashboardEvents = [
  { id: "birthday", date: "2026-11-22", time: "11:30", title: "家庭午餐", place: "老街餐廳" },
  { id: "dentist", date: "2026-12-16", time: "19:00", title: "牙科定期檢查", place: "仁愛診所" },
  ...schedule,
];

const dashboardTasks = [
  { id: "water", label: "水壺", done: true },
  { id: "lunch", label: "餐盒", done: false },
  { id: "mat", label: "野餐墊", done: false },
  { id: "jacket", label: "薄外套", done: false },
];

const dashboardMembers = [
  { id: "an", name: "小安", src: "/ui/aidan.svg", role: "成員" },
  { id: "lin", name: "林家豪", role: "管理員" },
  { id: "qing", name: "小晴", src: "/ui/luis.svg", role: "成員" },
];

const codeData = (data: readonly { label: string; value: number }[]) =>
  JSON.stringify(
    data.map(({ label, value }) => ({ label, value })),
    null,
    2,
  );

export function categories({
  size,
  theme,
  setTheme,
  notify,
}: {
  size: Size;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  notify: Notify;
}) {
  const groups: Category[] = [
    {
      id: "basics",
      title: "基本元件",
      icon: "category-outline",
      examples: [
        {
          name: "Button",
          title: "按鈕",
          wide: true,
          sample:
            '<Button size="$size" variant="light" shape="pill">開始使用</Button>',
          children: (
            <Stack direction="row" gap={16} justify="center">
              <Button size={size} icon="add" onClick={() => notify("已按下「新增行程」")}>
                新增行程
              </Button>
              <Button
                size={size}
                variant="entry"
                icon="login"
                onClick={() => notify("已按下「登入」")}
              >
                登入
              </Button>
              <Button
                size={size}
                variant="light"
                shape="pill"

                onClick={() => notify("已按下「開始使用」")}
              >
                開始使用
              </Button>
              <Button size={size} variant="contrast" onClick={() => notify("已按下「訂閱」")}>
                訂閱
              </Button>
              <Button size={size} variant="outline" onClick={() => notify("已按下「編輯」")}>
                編輯
              </Button>
              <Button size={size} variant="ghost" onClick={() => notify("已按下「取消」")}>
                取消
              </Button>
              <Button
                size={size}
                variant="secondary" tone="danger"
                icon="delete-outline"
                onClick={() => notify("已按下「刪除」")}
              >
                刪除
              </Button>
              <Button variant="inline" onClick={() => notify("已按下「忘記密碼」")}>
                忘記密碼
              </Button>
              <Button size={size} disabled>
                已停用
              </Button>
            </Stack>
          ),
        },
        {
          name: "Button",
          title: "情境與強調",
          wide: true,
          sample: '<Button tone="success" size="$size">核准加入</Button>\n<Button tone="danger" variant="secondary" size="$size">移除</Button>',
          children: (
            <Stack direction="row" gap={16} justify="center">
              {([
                ["info", "儲存變更"], ["success", "核准加入"], ["warning", "還原預設"],
                ["danger", "確認刪除"], ["neutral", "取消"],
              ] as const).map(([tone, label]) => (
                <Stack gap={8} key={tone}>
                  <Button size={size} tone={tone} onClick={() => notify(label, tone === "neutral" ? "info" : tone)}>{label}</Button>
                  <Button size={size} tone={tone} variant="secondary" onClick={() => notify(label, tone === "neutral" ? "info" : tone)}>{label}</Button>
                </Stack>
              ))}
            </Stack>
          ),
        },
        {
          name: "Badge",
          title: "狀態標籤",
          sample: '<Badge tone="success" size="$size">已完成</Badge>',
          children: (
            <Stack direction="row" gap={12} justify="center">
              <Badge size={size} tone="info">
                進行中
              </Badge>
              <Badge size={size} tone="success">
                已完成
              </Badge>
              <Badge size={size} tone="warning">
                待確認
              </Badge>
              <Badge size={size} tone="danger">未通過</Badge>
              <Badge size={size}>已取消</Badge>
            </Stack>
          ),
        },
        {
          name: "Avatar",
          title: "頭像",
          sample: '<Avatar name="小安" src="/ui/aidan.svg" size="$size" />',
          children: (
            <Stack direction="row" gap={16} justify="center">
              {people.map((person) => (
                <Avatar key={person.name} {...person} size={size} />
              ))}
            </Stack>
          ),
        },
        {
          name: "AvatarGroup",
          title: "頭像堆疊",
          sample: '<AvatarGroup items={people} size="$size" />',
          children: (
            <Stack direction="row" gap={16} justify="center">
              <AvatarGroup items={people} size={size} />
            </Stack>
          ),
        },
        {
          name: "Tooltip",
          title: "操作提示",
          sample: '<Button size="$size">匯出<Tooltip label="下載本月收支明細" /></Button>',
          children: (
            <Button size={size}>匯出<Tooltip label="下載本月收支明細" /></Button>
          ),
        },
        {
          name: "IconButton",
          title: "圖示按鈕",
          sample: '<IconButton label="加入收藏" icon="favorite-outline" size="$size" />',
          children: <IconButtons size={size} />,
        },
        {
          name: "Link",
          title: "連結",
          sample: '<Link href="/" size="$size">首頁</Link>',
          children: (
            <Stack direction="row" gap={24} justify="center">
              <Link href="/" size={size}>
                首頁
              </Link>
              <Link href="https://www.shadcn.io/icons/material-symbols" external size={size}>
                Material Symbols
              </Link>
            </Stack>
          ),
        },
        {
          name: "HearthLandscape",
          title: "湖畔小屋插畫",
          sample: "<HearthLandscape />",
          children: <HearthLandscape />,
        },
        {
          name: "BrandMark",
          title: "品牌標誌",
          sample: '<BrandMark size="$size" label="Hearth" />',
          children: (
            <Stack direction="row" gap={24} align="center" justify="center">
              <BrandMark size="sm" label="Hearth 小尺寸標誌" />
              <BrandMark size="md" label="Hearth 中尺寸標誌" />
              <BrandMark size="lg" label="Hearth 大尺寸標誌" />
            </Stack>
          ),
        },
        {
          name: "Icon",
          title: "圖示",
          sample: '<Icon name="calendar-month-outline" label="行事曆" size="$size" />',
          children: (
            <Stack direction="row" gap={24} justify="center">
              <Icon name="home-outline" label="首頁" size={size} />
              <Icon name="calendar-month-outline" label="行事曆" size={size} />
              <Icon name="group-outline" label="成員" size={size} />
              <Icon name="edit-outline" label="編輯" size={size} />
            </Stack>
          ),
        },
        {
          name: "Text",
          title: "文字",
          sample: "<Text muted small>僅限成員</Text>",
          children: (
            <Stack gap={4} align="center">
              <Text>行事曆</Text>
              <Text muted small>
                僅限成員
              </Text>
            </Stack>
          ),
        },
      ],
    },
    {
      id: "forms",
      title: "表單輸入",
      icon: "article-outline",
      examples: [
        {
          name: "TextField",
          title: "輸入框",
          stretch: true,
          sample: '<TextField label="行程名稱" size="$size" required />',
          children: <TextInput size={size} />,
        },
        {
          name: "Select",
          title: "下拉選單",
          stretch: true,
          sample:
            '<Select label="提醒時間" description="只適用於這次行程。" size="$size" options={[{ label: "當天", value: "today" }, { label: "前一天", value: "before" }]} />',
          children: (
            <Select
              label="提醒時間"
              description="只適用於這次行程。"
              defaultValue="today"
              size={size}
              options={[
                { value: "today", label: "當天" },
                { value: "before", label: "前一天" },
                { value: "off", label: "不提醒" },
              ]}
            />
          ),
        },
        {
          name: "DatePicker",
          title: "日期選擇器",
          stretch: true,
          sample: '<DatePicker label="行程日期" size="$size" defaultValue="2026-12-13" />',
          children: <DatePicker label="行程日期" size={size} defaultValue="2026-12-13" />,
        },
        {
          name: "TimePicker",
          title: "時間選擇器",
          stretch: true,
          sample: '<TimePicker label="集合時間" size="$size" defaultValue="09:30" />',
          children: <TimePicker label="集合時間" size={size} defaultValue="09:30" />,
        },
        {
          name: "DateRangePicker",
          title: "日期範圍",
          stretch: true,
          sample:
            '<DateRangePicker label="旅行日期" size="$size" defaultValue={{start:"2026-12-13", end:"2026-12-16"}} />',
          children: (
            <DateRangePicker
              label="旅行日期"
              size={size}
              defaultValue={{ start: "2026-12-13", end: "2026-12-16" }}
            />
          ),
        },
        {
          name: "ColorPicker",
          title: "顏色選擇器",
          stretch: true,
          sample: '<ColorPicker label="行程顏色" size="$size" defaultValue="#0EA5E9" />',
          children: <ColorPicker label="行程顏色" size={size} />,
        },
        {
          name: "ComboBox",
          title: "搜尋選單",
          stretch: true,
          sample: '<ComboBox label="成員" options={members} size="$size" />',
          children: (
            <ComboBox
              label="成員"
              size={size}
              options={people.map((p) => ({ label: p.name, value: p.name }))}
            />
          ),
        },
        {
          name: "NumberField",
          title: "數字輸入框",
          stretch: true,
          sample: '<NumberField label="出席人數" description="包含自己。" size="$size" min={1} defaultValue={1} />',
          children: <NumberField label="出席人數" description="包含自己。" size={size} min={1} defaultValue={1} />,
        },
        {
          name: "Slider",
          title: "滑桿",
          stretch: true,
          sample:
            '<Slider label="提前提醒（分鐘）" size="$size" max={60} step={5} defaultValue={15} />',
          children: (
            <Slider label="提前提醒（分鐘）" size={size} max={60} step={5} defaultValue={15} />
          ),
        },
        {
          name: "TextArea",
          title: "多行輸入框",
          stretch: true,
          sample: '<TextArea label="備註" size="$size" rows={3} />',
          children: <TextArea label="備註" placeholder="集合地點或攜帶物品" size={size} />,
        },
        {
          name: "SearchField",
          title: "搜尋框",
          stretch: true,
          sample: '<SearchField label="搜尋行程" size="$size" value={query} onChange={setQuery} />',
          children: <Search size={size} />,
        },
        {
          name: "Checkbox",
          title: "核取方塊",
          sample: '<Checkbox task label="帶水壺" size="$size" defaultChecked />',
          children: (
            <Stack direction="row" gap={24}>
              <Checkbox task label="帶水壺" size={size} defaultChecked />
              <Checkbox task label="帶餐具" size={size} />
            </Stack>
          ),
        },
        {
          name: "Switch",
          title: "開關",
          sample: '<Switch label="行前提醒" size="$size" defaultChecked />',
          children: <Switch label="行前提醒" size={size} defaultChecked />,
        },
        {
          name: "RadioGroup",
          title: "單選群組",
          stretch: true,
          sample:
            '<RadioGroup label="分享對象" size="$size" value={scope} onChange={setScope} options={[{ label: "所有成員", value: "family" }, { label: "僅自己", value: "private" }]} />',
          children: <Radios size={size} />,
        },
        {
          name: "SegmentedControl",
          title: "分段控制",
          sample:
            '<SegmentedControl label="顯示範圍" size="$size" value={period} onChange={setPeriod} options={[{ label: "日", value: "day" }, { label: "週", value: "week" }]} />',
          children: <Segments size={size} />,
        },
        {
          name: "FormActions",
          title: "表單操作",
          stretch: true,
          sample: '<FormActions size="$size" onCancel={cancel} submitLabel="儲存變更" onConfirm={save} />',
          children: (
            <FormActions size={size} onCancel={() => notify("已取消")} submitLabel="儲存變更"
              onConfirm={() => notify("已儲存變更", "success")} />
          ),
        },
        {
          name: "Form",
          title: "表單",
          stretch: true,
          sample: '<Form label="打包清單" onSubmit={handleSubmit}>{children}</Form>',
          children: <PackingForm size={size} />,
        },
        {
          name: "Form",
          title: "左右對齊欄位",
          stretch: true,
          sample:
            '<Stack gap={8}><Select label="分類" layout="inline" size="$size" options={options} /><DatePicker label="日期" layout="inline" size="$size" defaultValue="2026-12-13" /><TimePicker label="時間" layout="inline" size="$size" defaultValue="09:30" /></Stack>',
          children: (
            <Stack gap={8}>
              <Select
                label="分類"
                layout="inline"
                size={size}
                defaultValue="family"
                options={calendarCategories.map(({ id, label, color }) => ({ value: id, label, color }))}
              />
              <DatePicker
                label="日期"
                layout="inline"
                size={size}
                defaultValue="2026-12-13"
              />
              <TimePicker
                label="時間"
                layout="inline"
                size={size}
                defaultValue="09:30"
              />
            </Stack>
          ),
        },
        {
          name: "PasswordStrength",
          title: "密碼強度與規則檢核",
          stretch: true,
          sample: "<PasswordStrength value={password} />",
          children: <PasswordStrengthExample size={size} />,
        },
        {
          name: "ChoiceList",
          title: "卡片式單選清單",
          stretch: true,
          sample: '<ChoiceList label="性別" value={value} onChange={setValue} options={options} />',
          children: <ChoiceListExample />,
        },
        {
          name: "WheelPicker",
          title: "滾輪數字選擇器",
          stretch: true,
          sample: '<WheelPicker label="年齡" value={age} min={1} max={120} unit="歲" onChange={setAge} />',
          children: <WheelPickerExample />,
        },
      ],
    },
    {
      id: "navigation",
      title: "導覽元件",
      icon: "explore-outline",
      examples: [
        {
          name: "DropdownMenu",
          title: "操作選單",
          sample:
            '<DropdownMenu label="行程操作" size="$size" items={[{label:"編輯",value:"edit"}]} onAction={handleAction} />',
          children: (
            <DropdownMenu
              label="行程操作"
              size={size}
              items={[
                { label: "編輯行程", value: "編輯行程", icon: "edit-outline" },
                { label: "複製行程", value: "複製行程", icon: "content-copy" },
                { label: "刪除行程", value: "刪除行程", icon: "delete-outline", tone: "danger" },
              ]}
              onAction={(item) => notify(`已選擇「${item}」`)}
            />
          ),
        },
        {
          name: "Tabs",
          title: "頁籤",
          stretch: true,
          sample:
            '<Tabs label="清單" size="$size" items={[{ label: "採買", content: "牛奶、雞蛋" }, { label: "家務", content: "澆花" }]} />',
          children: (
            <Tabs
              label="清單"
              size={size}
              items={[
                { label: "採買", content: "牛奶、雞蛋" },
                { label: "家務", content: "澆花" },
                { label: "出遊", content: "野餐墊、水壺" },
              ]}
            />
          ),
        },
        {
          name: "Breadcrumbs",
          title: "麵包屑",
          sample: '<Breadcrumbs items={[{ href: "/", label: "Hearth" }]} current="元件庫" />',
          children: (
            <Breadcrumbs
              items={[
                { label: "Hearth", href: "/" },
                { label: "元件庫", href: "/ui" },
              ]}
              current="導覽元件"
            />
          ),
        },
        {
          name: "Pagination",
          title: "分頁",
          sample: '<Pagination page={page} pages={7} onChange={setPage} size="$size" />',
          children: <Pages size={size} />,
        },
        {
          name: "Navbar",
          title: "頂部導覽列",
          stretch: true,
          wide: true,
          sample:
            '<Navbar brand="Hearth" title="行事曆" items={[{ href: "/calendar", label: "事件行事曆" }, { href: "/", label: "總覽" }]} current="/calendar" actions={<Button size="sm" variant="secondary" href="/login">登入</Button>} />',
          children: (
            <Navbar
              brand="Hearth"
              title="行事曆"
              items={[
                { href: "/calendar", label: "事件行事曆", icon: "calendar-month-outline" },
                { href: "/", label: "總覽", icon: "home-outline" },
              ]}
              current="/calendar"
              actions={
                <>
                  <Popover
                    label="行程提醒"
                    icon="notifications-outline"
                    iconOnly
                    variant="ghost"
                    size="sm"
                  >
                    <Text small>今日共有 2 筆行程提醒。</Text>
                  </Popover>
                  <Popover
                    label="行事曆偏好設定"
                    icon="settings-outline"
                    iconOnly
                    variant="ghost"
                    size="sm"
                  >
                    <Text small>可調整時間區間、每週起始日與時間格密度。</Text>
                  </Popover>
                </>
              }
            />
          ),
        },
        {
          name: "Sidebar",
          title: "側邊欄",
          stretch: true,
          sample:
            '<Sidebar label="分類" current="/ui" items={[{ href: "/ui", label: "基本元件" }]} />',
          children: <Sidebar label="分類範例" current="/ui" items={nav} />,
        },
      ],
    },
    {
      id: "layout",
      title: "頁面架構",
      icon: "space-dashboard-outline",
      examples: [
        {
          name: "AppShell",
          title: "網站框架",
          stretch: true,
          wide: true,
          sample:
            '<AppShell title="元件庫" navLabel="分類" items={[{ href: "/ui", label: "基本元件" }]}>行事曆</AppShell>',
          children: (
            <AppShell title="元件庫" items={nav} current="/ui" navLabel="分類範例" embedded>
              <Text>行事曆</Text>
            </AppShell>
          ),
        },
        {
          name: "ModuleBoard",
          title: "可調整的模組版面",
          stretch: true,
          wide: true,
          sample: '<ModuleBoard modules={{ agenda: { title: "行程", lane: "left" }, members: { title: "成員", lane: "right" } }} content={{ agenda: <Text>今天沒有行程。</Text>, members: <Text>尚無成員。</Text> }} />',
          children: (
            <ModuleBoard
              modules={{
                agenda: { title: "行程", lane: "left" },
                members: { title: "成員", lane: "right" },
                calendar: { title: "月曆", lane: "left" },
              }}
              content={{
                agenda: <Text>今天沒有行程。</Text>,
                members: <AvatarGroup items={people} />,
                calendar: <Calendar label="月曆" />,
              }}
            />
          ),
        },
        {
          name: "WorkspaceShell",
          title: "工作區版面",
          stretch: true,
          wide: true,
          sample: '<WorkspaceShell title="行事曆" items={items} current="/calendar">{children}</WorkspaceShell>',
          children: (
            <WorkspaceShell title="行事曆" embedded items={workspaceNavItems} current="/calendar" user={calendarUser}>
              <EmptyState message="今天沒有行程。" />
            </WorkspaceShell>
          ),
        },
        {
          name: "InsetShell",
          title: "內嵌側欄框架",
          stretch: true,
          wide: true,
          sample:
            '<InsetShell brand="Hearth" items={navItems} current="/calendar" user={user} defaultLanguage="zh-Hant">頁面內容</InsetShell>',
          children: (
            <InsetShell
              brand="Hearth"
              items={workspaceNavItems}
              current="/calendar"
              user={calendarUser}
              header={<Text>行事曆</Text>}
              embedded
              showThemeSwitch
            >
              <Text muted>獨立的內嵌側邊欄框架，可包覆各正式頁面與多欄工作區。</Text>
            </InsetShell>
          ),
        },
        {
          name: "SiteHeader",
          title: "網站頁首",
          stretch: true,
          wide: true,
          sample: '<SiteHeader title="行事曆" />',
          children: <SiteHeader title="行事曆" actions={<Avatar {...people[0]} />} />,
        },
        {
          name: "Page",
          title: "單欄頁面",
          stretch: true,
          sample: "<Page>成員</Page>",
          children: (
            <Page embedded>
              <Stack gap={8}>
                <PageHeader title="成員" level={3} />
                <Text>小安、小晴、林家豪</Text>
              </Stack>
            </Page>
          ),
        },
        {
          name: "PageHeader",
          title: "頁面標題",
          stretch: true,
          sample: '<PageHeader title="行事曆" />',
          children: (
            <PageHeader title="行事曆" level={3} actions={<Link href="/">首頁</Link>} />
          ),
        },
        {
          name: "Stack",
          title: "排列",
          sample: '<Stack direction="row" gap={12}>{children}</Stack>',
          children: (
            <Stack direction="row" gap={12}>
              <Avatar {...people[0]} />
              <Text>小安</Text>
            </Stack>
          ),
        },
        {
          name: "Grid",
          title: "網格",
          stretch: true,
          sample: "<Grid columns={2} gap={16}>{children}</Grid>",
          children: (
            <Grid>
              {people.slice(0, 2).map((person) => (
                <Stack key={person.name} direction="row" gap={8}>
                  <Avatar {...person} size="sm" />
                  <Text>{person.name}</Text>
                </Stack>
              ))}
            </Grid>
          ),
        },
        {
          name: "ThemeSwitch",
          title: "主題切換",
          wide: true,
          sample: "<ThemeSwitch sync={false} value={theme} onChange={setTheme} />",
          children: <ThemeSwitch sync={false} value={theme} onChange={setTheme} />,
        },
        {
          name: "ThemeSwitch",
          title: "主題預覽",
          wide: true,
          stretch: true,
          sample: "<ThemeSwitch sync={false} preview value={theme} onChange={setTheme} />",
          children: <ThemeSwitch sync={false} preview value={theme} onChange={setTheme} />,
        },
        {
          name: "LandingHero",
          title: "首頁主視覺",
          wide: true,
          stretch: true,
          sample: '<LandingHero title="日常收支與行程" primaryAction={{ label: "前往總覽", href: "/" }} compact />',
          children: (
            <LandingHero
              title="日常收支與行程"
              primaryAction={{ label: "前往總覽", href: "/" }}
              secondaryAction={{ label: "開啟行事曆", href: "/calendar" }}
              compact
            />
          ),
        },
        {
          name: "LandingSection",
          title: "首頁區塊",
          wide: true,
          stretch: true,
          sample: '<LandingSection title="週末行程" description="週日 09:30，河濱公園南門集合。" />',
          children: <LandingSection title="週末行程" description="週日 09:30，河濱公園南門集合。" />,
        },
        {
          name: "SiteFooter",
          title: "頁尾導覽",
          wide: true,
          stretch: true,
          sample: '<SiteFooter brand="Hearth" columns={columns} copyright="© 2026 Hearth" />',
          children: (
            <SiteFooter
              brand="Hearth"
              columns={[
                {
                  heading: "工作區",
                  links: [
                    { label: "總覽", href: "/" },
                    { label: "行事曆", href: "/calendar" },
                  ],
                },
                {
                  heading: "帳號",
                  links: [
                    { label: "個人資料", href: "/settings" },
                    { label: "登入裝置", href: "/settings?section=security&tab=devices" },
                  ],
                },
                {
                  heading: "偏好",
                  links: [
                    { label: "外觀與介面", href: "/settings?section=appearance" },
                    { label: "記帳偏好", href: "/settings?section=accounting" },
                  ],
                },
              ]}
              copyright="© 2026 Hearth"
            />
          ),
        },
      ],
    },
    {
      id: "data",
      title: "資料展示",
      icon: "data-table-outline",
      examples: [
        {
          name:"Calendar", title:"月曆",
          sample:'<Calendar label="月曆" defaultValue="2026-12-13" marked={["2026-12-13", "2026-12-19", "2026-12-26"]} />',
          children:<Calendar label="月曆" defaultValue="2026-12-13" marked={schedule.map(item=>item.date)}/>,
        },
        {
          name:"RangeCalendar", title:"區間月曆",
          sample:'<RangeCalendar label="旅行期間" defaultValue={{ start:"2026-12-13", end:"2026-12-17" }} />',
          children:<RangeCalendar label="旅行期間" defaultValue={{start:"2026-12-13",end:"2026-12-17"}}/>,
        },
        {
          name:"Timeline", title:"時間軸",
          sample:'<Timeline items={[{id:"park",time:"09:30",title:"河濱野餐",place:"河濱公園"}]} />',
          children:<Timeline items={schedule.slice(0,3)} />,
        },
        {
          name: "DataTable",
          title: "互動資料表",
          wide: true,
          stretch: true,
          sample:
            '<DataTable size="$size" variant="striped" sortable columnToggle caption="週末行程" columns={[{ label: "行程" }, { label: "人數", numeric: true }]} rows={rows} />',
          children: <InteractiveTable size={size} />,
        },
        {
          name: "DataTable",
          title: "空白資料表",
          stretch: true,
          sample: '<DataTable caption="待辦清單" columns={[{ label: "事項" }, { label: "負責人" }]} rows={[]} />',
          children: <DataTable caption="待辦清單" columns={[{ label: "事項" }, { label: "負責人" }]} rows={[]} />,
        },
        {
          name: "DataTable",
          title: "緊湊格線表",
          wide: true,
          stretch: true,
          sample:
            '<DataTable size="$size" variant="bordered" sortable caption="2026 季度天數" columns={columns} rows={rows} />',
          children: (
            <DataTable
              caption="2026 季度天數"
              size={size}
              variant="bordered"
              sortable
              columns={[
                { id: "q", label: "季度" },
                { id: "days", label: "總天數", numeric: true },
                { id: "weekdays", label: "平日", numeric: true },
                { id: "weekends", label: "週末", numeric: true },
              ]}
              rows={quarters.map((q) => ({
                id: q.label,
                cells: [q.label, `${q.days} 天`, `${q.comparison} 天`, `${q.value} 天`],
                sortValues: [q.label, q.days, q.comparison, q.value],
              }))}
            />
          ),
        },
        {
          name: "Progress",
          title: "進度條",
          stretch: true,
          sample:
            '<Progress size="$size" label="野餐準備" value={packed.length} max={tasks.length} />',
          children: <Checklist size={size} />,
        },
        {
          name: "Disclosure",
          title: "展開區塊",
          stretch: true,
          sample: '<Disclosure title="野餐清單" scrollOnOpen>水壺、餐具、野餐墊</Disclosure>',
          children: <Disclosure title="野餐清單" scrollOnOpen>水壺、餐具、野餐墊</Disclosure>,
        },
        {
          name: "Card",
          title: "多樣化卡片",
          wide: true,
          stretch: true,
          sample:
            '<Card variant="elevated" leading={<CardDateBadge month="12月" day={13} />} title="河濱野餐" subtitle="週日 09:30，河濱公園" tags={[{ label: "出遊聚餐", tone: "info" }]} meta={[{ label: "進度", value: "2 / 4" }]} />',
          children: <CardGallery />,
        },
      ],
    },
    {
      id: "feedback",
      title: "操作回饋",
      icon: "notifications-outline",
      examples: [
        {
          name: "Alert",
          title: "提示訊息",
          sample: '<Alert tone="success">清單已儲存</Alert>',
          children: (
            <Stack gap={12}>
              <Alert tone="success">清單已儲存</Alert>
              <Alert tone="danger">請重新選擇日期。</Alert>
            </Stack>
          ),
        },
        {
          name: "ConfirmDialog",
          title: "刪除與草稿確認",
          sample: '<ConfirmDialog title="刪除行程" message="確定刪除「家庭聚餐」嗎？" confirmLabel="確認刪除" open={open} onClose={close} onConfirm={remove} />',
          children: <ConfirmExample size={size} notify={notify} />,
        },
        {
          name: "Dialog",
          title: "對話框",
          sample:
            '<Dialog title="家庭聚餐" open={open} onClose={() => setOpen(false)}>要參加週日的家庭聚餐嗎？</Dialog>',
          children: <DialogExample size={size} notify={notify} />,
        },
        {
          name: "Drawer",
          title: "抽屜",
          sample:
            '<Drawer side="right" width={416} footer={actions} title="提醒設定" open={open} onClose={() => setOpen(false)}>{children}</Drawer>',
          children: <DrawerExample size={size} notify={notify} />,
        },
        {
          name: "Popover",
          title: "浮動面板",
          sample: '<Popover label="聚餐詳情" size="$size">週日 18:30，家中餐廳</Popover>',
          children: (
            <Popover label="聚餐詳情" size={size}>
              <Stack gap={4}>
                <Text>家庭聚餐</Text>
                <Text small muted>
                  週日 18:30，家中餐廳
                </Text>
              </Stack>
            </Popover>
          ),
        },
        {
          name: "NotificationList",
          title: "通知清單",
          stretch: true,
          sample: '<NotificationList items={items} defaultFilter="unread" onMarkAllRead={markAllRead} onClearRead={clearRead} />',
          children: <NotificationListExample />,
        },
        {
          name: "Toast",
          title: "短暫通知",
          wide: true,
          sample: '<Toast tone="success" message={message} onClose={() => setMessage("")} />',
          children: (
            <Stack direction="row" gap={8} justify="center">
              <Button
                size={size}
                variant="secondary"
                onClick={() => notify("家庭聚餐將於 18:30 開始")}
              >
                一般
              </Button>
              <Button
                size={size}
                variant="secondary"
                onClick={() => notify("行程已儲存", "success")}
              >
                成功
              </Button>
              <Button
                size={size}
                variant="secondary"
                onClick={() => notify("這段時間已有其他行程", "warning")}
              >
                警告
              </Button>
              <Button
                size={size}
                variant="secondary"
                onClick={() => notify("儲存失敗，請重試。", "danger")}
              >
                錯誤
              </Button>
              <Button
                size={size}
                variant="secondary"
                onClick={() =>
                  notify("已刪除「公園散步」", {
                    tone: "info",
                    duration: 6000,
                    action: {
                      label: "復原",
                      onClick: () => notify("已復原「公園散步」", "success"),
                    },
                  })
                }
              >
                可復原
              </Button>
            </Stack>
          ),
        },
        {
          name: "Skeleton",
          title: "載入骨架",
          stretch: true,
          sample: '<Skeleton variant="list" label="正在載入明細" />',
          children: <SkeletonExample />,
        },
        {
          name: "Loading",
          title: "載入中",
          wide: true,
          sample: '<Loading size="lg" label="正在載入行事曆" />',
          children: (
            <Stack gap={24} align="center">
              <Loading size="sm" label="正在同步" />
              <Loading label="正在載入行程" />
              <Loading size="lg" label="正在載入行事曆" />
            </Stack>
          ),
        },
        {
          name: "PageStatus",
          title: "整頁載入",
          sample: '<PageStatus title="正在載入總覽" />',
          children: <PageStatus embedded title="正在載入總覽" />,
        },
        {
          name: "PageStatus",
          title: "載入失敗",
          stretch: true,
          sample: '<PageStatus title="無法載入行事曆" message="請檢查網路連線後再試一次。" onRetry={retry} />',
          children: <PageStatus embedded title="無法載入行事曆" message="請檢查網路連線後再試一次。" onRetry={() => notify("已重新載入")} />,
        },
        {
          name: "PageStatus",
          title: "404 找不到頁面",
          sample: '<PageStatus code={404} />',
          children: <PageStatus embedded code={404} />,
        },
        {
          name: "PageStatus",
          title: "403 權限不足",
          sample: '<PageStatus code={403} />',
          children: <PageStatus embedded code={403} />,
        },
        {
          name: "EmptyState",
          title: "空白狀態",
          wide: true,
          stretch: true,
          sample: '<EmptyState title="找不到符合的行程" icon="search" action={<Button size="$size" variant="outline" onClick={clear}>清除篩選</Button>} />',
          children: <EmptyResults size={size} />,
        },
      ],
    },
  ];
  const counts = groups.map((group) => ({ label: group.title, value: group.examples.length }));
  const halfYear = weekends.slice(0, 6);
  const totalWeekends = weekends.reduce((sum, m) => sum + m.value, 0);
  const totalDays = weekends.reduce((sum, m) => sum + m.days, 0);
  const totalWeekdays = weekends.reduce((sum, m) => sum + m.weekdays, 0);
  const monthlyDays = weekends.map((m) => ({ label: m.label, value: m.days }));
  const monthlyWeekdays = weekends.map((m) => ({ label: m.label, value: m.weekdays }));
  const h1Days = halfYear.reduce((sum, m) => sum + m.days, 0);
  const h2Days = weekends.slice(6).reduce((sum, m) => sum + m.days, 0);
  const h2DaysDelta = h2Days - h1Days;
  const h2DaysPct = `${h2DaysDelta >= 0 ? "+" : ""}${((h2DaysDelta / h1Days) * 100).toFixed(1)}%`;
  const decWeekendDelta = weekends[11].value - weekends[10].value;
  const decWeekendPct = `${decWeekendDelta >= 0 ? "+" : ""}${((decWeekendDelta / weekends[10].value) * 100).toFixed(1)}%`;
  const decWeekdayDelta = weekends[11].weekdays - weekends[10].weekdays;
  const decWeekdayPct = `${decWeekdayDelta >= 0 ? "+" : ""}${((decWeekdayDelta / weekends[10].weekdays) * 100).toFixed(1)}%`;

  groups.push({
    id: "charts",
    title: "圖表",
    icon: "bar-chart",
    examples: [
      {
        name: "LineChart",
        title: "折線圖",
        wide: true,
        stretch: true,
        sample: `<LineChart title="2026 上半年每月週末天數" size="$size" data={${codeData(halfYear)}} />`,
        children: <LineChart title="2026 上半年每月週末天數" data={halfYear} size={size} />,
      },
      {
        name: "LineChart",
        title: "空白圖表",
        stretch: true,
        sample: '<LineChart title="每日收支" data={[]} />',
        children: <LineChart title="每日收支" data={[]} />,
      },
      {
        name: "AreaChart",
        title: "面積圖",
        stretch: true,
        sample: `<AreaChart title="2026 下半年每月週末天數" size="$size" data={${codeData(weekends.slice(6))}} />`,
        children: (
          <AreaChart title="2026 下半年每月週末天數" size={size} data={weekends.slice(6)} />
        ),
      },
      {
        name: "MiniChart",
        title: "卡片迷你圖",
        stretch: true,
        sample: '<Card title="每月週末天數"><MiniChart label="每月週末天數" variant="bar" data={weekends} unit=" 天" /></Card>',
        children: (
          <Card title="每月週末天數">
            <MiniChart label="每月週末天數" variant="bar" data={weekends} unit=" 天" />
          </Card>
        ),
      },
      {
        name: "BarChart",
        title: "水平條圖",
        stretch: true,
        sample: `<BarChart title="基礎分類元件數" size="$size" data={${codeData(counts)}} />`,
        children: <BarChart title="基礎分類元件數" data={counts} size={size} />,
      },
      {
        name: "ColumnChart",
        title: "直條圖",
        stretch: true,
        sample: '<ColumnChart title="2026 全年每月週末" unit=" 天" size="$size" data={weekends} />',
        children: <ColumnChart title="2026 全年每月週末" unit=" 天" data={weekends} size={size} />,
      },
      {
        name: "HorizontalBarChart",
        title: "橫向長條圖",
        stretch: true,
        sample: '<HorizontalBarChart title="基礎分類元件數" unit=" 項" size="$size" data={counts} />',
        children: <HorizontalBarChart title="基礎分類元件數" unit=" 項" data={counts} size={size} />,
      },
      {
        name: "GroupedBarChart",
        title: "分組長條圖",
        stretch: true,
        sample:
          '<GroupedBarChart title="上半年週六與週日" series={["週六", "週日"]} unit=" 天" size="$size" data={halfYearSplit} />',
        children: (
          <GroupedBarChart
            title="上半年週六與週日"
            series={["週六", "週日"]}
            unit=" 天"
            data={halfYearSplit}
            size={size}
          />
        ),
      },
      {
        name: "StackedBarChart",
        title: "堆疊長條圖",
        stretch: true,
        sample:
          '<StackedBarChart title="全年平日與週末" series={["平日", "週末"]} unit=" 天" size="$size" data={fullYearSplit} />',
        children: (
          <StackedBarChart
            title="全年平日與週末"
            series={["平日", "週末"]}
            unit=" 天"
            data={fullYearSplit}
            size={size}
          />
        ),
      },
      {
        name: "DivergingBarChart",
        title: "正負長條圖",
        stretch: true,
        sample:
          '<DivergingBarChart title="各月與 30 天差值" unit=" 天" size="$size" data={monthDeviation} />',
        children: (
          <DivergingBarChart
            title="各月與 30 天差值"
            unit=" 天"
            data={monthDeviation}
            size={size}
          />
        ),
      },
      {
        name: "MultiLineChart",
        title: "多線折線圖",
        stretch: true,
        sample:
          '<MultiLineChart title="全年平日與週末趨勢" series={["平日", "週末"]} unit=" 天" size="$size" data={fullYearSplit} />',
        children: (
          <MultiLineChart
            title="全年平日與週末趨勢"
            series={["平日", "週末"]}
            unit=" 天"
            data={fullYearSplit}
            size={size}
          />
        ),
      },
      {
        name: "StepLineChart",
        title: "階梯折線圖",
        stretch: true,
        sample: '<StepLineChart title="各月週末階梯變化" unit=" 天" size="$size" data={weekends} />',
        children: (
          <StepLineChart title="各月週末階梯變化" unit=" 天" data={weekends} size={size} />
        ),
      },
      {
        name: "StackedAreaChart",
        title: "堆疊面積圖",
        stretch: true,
        sample:
          '<StackedAreaChart title="平日與週末累計分布" series={["平日", "週末"]} unit=" 天" size="$size" data={fullYearSplit} />',
        children: (
          <StackedAreaChart
            title="平日與週末累計分布"
            series={["平日", "週末"]}
            unit=" 天"
            data={fullYearSplit}
            size={size}
          />
        ),
      },
      {
        name: "StepAreaChart",
        title: "階梯面積圖",
        stretch: true,
        sample: '<StepAreaChart title="上半年週末階梯面積" unit=" 天" size="$size" data={halfYear} />',
        children: (
          <StepAreaChart title="上半年週末階梯面積" unit=" 天" data={halfYear} size={size} />
        ),
      },
      {
        name: "ComposedChart",
        title: "混合圖表",
        stretch: true,
        sample:
          '<ComposedChart title="平日長條與週末折線" series={["平日", "週末"]} unit=" 天" size="$size" data={fullYearSplit} />',
        children: (
          <ComposedChart
            title="平日長條與週末折線"
            series={["平日", "週末"]}
            unit=" 天"
            data={fullYearSplit}
            size={size}
          />
        ),
      },
      {
        name: "Sparkline",
        title: "迷你趨勢線",
        stretch: true,
        sample: '<Sparkline title="全年週末迷你趨勢" unit=" 天" size="$size" data={weekends} />',
        children: <Sparkline title="全年週末迷你趨勢" unit=" 天" data={weekends} size={size} />,
      },
      {
        name: "PieChart",
        title: "圓餅圖",
        stretch: true,
        sample: '<PieChart title="2026 各季週末分布" unit=" 天" size="$size" data={quarters} />',
        children: <PieChart title="2026 各季週末分布" unit=" 天" data={quarters} size={size} />,
      },
      {
        name: "RadarChart",
        title: "雷達圖",
        stretch: true,
        sample:
          '<RadarChart title="各季週末與平日" series={["週末", "平日"]} unit=" 天" size="$size" data={quarters} />',
        children: (
          <RadarChart
            title="各季週末與平日"
            series={["週末", "平日"]}
            unit=" 天"
            data={quarters}
            size={size}
          />
        ),
      },
      {
        name: "ScatterChart",
        title: "散佈圖",
        stretch: true,
        sample: '<ScatterChart title="各月週末天數散佈" unit=" 天" size="$size" data={weekends} />',
        children: <ScatterChart title="各月週末天數散佈" unit=" 天" data={weekends} size={size} />,
      },
      {
        name: "RingChart",
        title: "多環圖",
        stretch: true,
        sample: '<RingChart title="各季週末多環比較" unit=" 天" size="$size" data={quarters} />',
        children: <RingChart title="各季週末多環比較" unit=" 天" data={quarters} size={size} />,
      },
      {
        name: "RadialGaugeChart",
        title: "半圓儀表",
        stretch: true,
        sample: '<RadialGaugeChart title="2026 全年天數組成" unit=" 天" size="$size" data={dayTypes} />',
        children: (
          <RadialGaugeChart title="2026 全年天數組成" unit=" 天" data={dayTypes} size={size} />
        ),
      },
      {
        name: "RadialChart",
        title: "環形進度",
        stretch: true,
        sample: `<RadialChart title="2026 週末天數占比" size="$size" value={${totalWeekends}} max={${totalDays}} />`,
        children: (
          <RadialChart
            title="2026 週末天數占比"
            size={size}
            value={totalWeekends}
            max={totalDays}
          />
        ),
      },
      {
        name: "DonutChart",
        title: "環形圖",
        stretch: true,
        sample: `<DonutChart title="2026 全年天數" size="$size" unit=" 天" data={${codeData(dayTypes)}} />`,
        children: <DonutChart title="2026 全年天數" data={dayTypes} unit=" 天" size={size} />,
      },
    ],
  });
  groups.push({
    id: "blocks",
    title: "組合區塊",
    icon: "layers-outline",
    examples: [
      {
        name: "SidebarInsetBlock",
        title: "內嵌側欄版面",
        wide: true,
        stretch: true,
        sample: '<SidebarInsetBlock brand="Hearth" user={{ name: "林家豪", role: "管理員" }} />',
        children: <SidebarInsetBlock brand="Hearth" user={{ name: "林家豪", role: "管理員" }} />,
      },
      {
        name: "SidebarTooltipBlock",
        title: "圖示收合與浮動選單",
        wide: true,
        stretch: true,
        sample: "<SidebarTooltipBlock />",
        children: <SidebarTooltipBlock />,
      },
      {
        name: "SystemOverview",
        title: "系統管理（示範資料）",
        wide: true,
        stretch: true,
        sample: '<SystemOverview status={status} onRefresh={refresh} onBackup={backup} />',
        children: <SystemOverviewExample notify={notify} />,
      },
      {
        name: "HouseholdDashboard",
        title: "總覽與個人收支",
        wide: true,
        stretch: true,
        sample: '<HouseholdDashboard today="2026-12-15" time="17:00" events={events} categories={categories} participants={participants} entries={entries} preferences={preferences} demo embedded />',
        children: (
          <HouseholdDashboard today="2026-12-15" time="17:00" events={initialCalendarEvents} categories={calendarCategories}
            participants={calendarParticipants} entries={demoLedger("2026-12-15")}
            preferences={initialSettingsAccountingPrefs} demo embedded />
        ),
      },
      {
        name: "CalendarPreferenceEditor",
        title: "行事曆偏好編輯",
        sample: '<CalendarPreferenceEditor value={calendar} today="2026-12-15" onSave={save} />',
        children: <CalendarPreferenceEditor value={initialSettingsCalendarPrefs} today="2026-12-15"
          onSave={async () => {
            notify("已示範儲存行事曆偏好", "success");
            return true;
          }} />,
      },
      {
        name: "CalendarWorkspace",
        title: "完整行事曆工作區",
        wide: true,
        stretch: true,
        sample:
          '<CalendarWorkspace defaultDate="2026-12-13" categories={categories} participants={participants} events={events} />',
        children: (
          <CalendarWorkspace
            defaultDate="2026-12-13"
            currentTime="09:45"
            categories={calendarCategories}
            participants={calendarParticipants}
            events={initialCalendarEvents}
            embedded
          />
        ),
      },
      {
        name: "SettingsWorkspace",
        title: "完整設定工作區",
        wide: true,
        stretch: true,
        sample:
          '<SettingsWorkspace today="2026-12-15" profile={profile} household={household} members={members} calendarPrefs={calendarPrefs} accountingPrefs={accountingPrefs} sessions={sessions} />',
        children: (
          <SettingsWorkspace
            today="2026-12-15"
            profile={initialSettingsProfile}
            household={initialSettingsHousehold}
            members={initialSettingsMembers}
            calendarPrefs={initialSettingsCalendarPrefs}
            accountingPrefs={initialSettingsAccountingPrefs}
            sessions={initialSettingsSessions}
            embedded
          />
        ),
      },
      {
        name: "FamilyWorkspace",
        title: "工作區",
        wide: true,
        stretch: true,
        sample:
          '<FamilyWorkspace spaceName="林家" defaultDate="2026-12-13" events={events} tasks={tasks} members={members} yearlySeries={weekends} />',
        children: (
          <FamilyWorkspace
            spaceName="林家"
            defaultDate="2026-12-13"
            events={dashboardEvents}
            tasks={dashboardTasks}
            members={dashboardMembers}
            yearlySeries={weekends}
          />
        ),
      },
      {
        name: "DashboardBlock",
        title: "儀表板預覽視窗",
        wide: true,
        stretch: true,
        sample:
          '<DashboardBlock defaultDate="2026-12-13" events={events} tasks={tasks} members={members} yearlySeries={weekends} />',
        children: (
          <DashboardBlock
            defaultDate="2026-12-13"
            events={dashboardEvents}
            tasks={dashboardTasks}
            members={dashboardMembers}
            yearlySeries={weekends}
          />
        ),
      },
      {
        name: "StatsBlock",
        title: "年度指標總覽",
        wide: true,
        stretch: true,
        sample:
          '<StatsBlock unit=" 天" metrics={[{ icon: "area-chart-outline", label: "週末天數", value: "104 天", detail: "12 月較上月少 1 天", trend: { label: "-11.1%", direction: "down" }, chart: { data: weekends, type: "area" } }]} />',
        children: (
          <StatsBlock
            unit=" 天"
            metrics={[
              {
                icon: "calendar-month-outline",
                label: "2026 總天數",
                value: `${totalDays} 天`,
                detail: `下半年較上半年多 ${h2DaysDelta} 天`,
                trend: { label: h2DaysPct, direction: "up" },
                chart: { data: monthlyDays, type: "line" },
              },
              {
                icon: "area-chart-outline",
                label: "週末天數",
                value: `${totalWeekends} 天`,
                detail: `12 月較上月少 ${Math.abs(decWeekendDelta)} 天`,
                trend: { label: decWeekendPct, direction: "down" },
                chart: { data: weekends, type: "area" },
              },
              {
                icon: "schedule",
                label: "平日天數",
                value: `${totalWeekdays} 天`,
                detail: `12 月較上月多 ${decWeekdayDelta} 天`,
                trend: { label: decWeekdayPct, direction: "up" },
                chart: { data: monthlyWeekdays, type: "line" },
              },
              {
                icon: "bar-chart",
                label: "平均每月週末",
                value: `${(totalWeekends / 12).toFixed(1)} 天`,
                detail: "最少 8 天，最多 10 天",
                trend: { label: "0%", direction: "flat" },
                chart: { data: weekends, type: "bar" },
              },
            ]}
          />
        ),
      },
      {
        name: "ScheduleTableBlock",
        title: "行程資料表",
        wide: true,
        stretch: true,
        sample: "<ScheduleTableBlock rows={scheduleRows} />",
        children: (
          <ScheduleTableBlock
            rows={[
              {
                id: "park",
                title: "河濱野餐",
                date: "2026-12-13",
                time: "09:30",
                place: "河濱公園",
                owner: "小安",
                status: "已確認",
                attendees: 4,
              },
              {
                id: "library",
                title: "圖書館還書",
                date: "2026-12-13",
                time: "15:00",
                place: "市立圖書館",
                owner: "小晴",
                status: "進行中",
                attendees: 2,
              },
              {
                id: "dinner",
                title: "家庭聚餐",
                date: "2026-12-13",
                time: "18:30",
                place: "家中餐廳",
                owner: "林家豪",
                status: "已確認",
                attendees: 6,
              },
              {
                id: "walk",
                title: "公園散步",
                date: "2026-12-19",
                time: "10:00",
                place: "大安森林公園",
                owner: "小安",
                status: "待確認",
                attendees: 3,
              },
              {
                id: "books",
                title: "採買年貨",
                date: "2026-12-26",
                time: "14:00",
                place: null,
                owner: "林家豪",
                status: "待確認",
                attendees: 4,
              },
            ]}
          />
        ),
      },
      {
        name: "ComparisonChartBlock",
        title: "互動雙系列圖表",
        wide: true,
        stretch: true,
        sample:
          '<ComparisonChartBlock title="2026 平日與週末比較" series={["平日", "週末"]} unit=" 天" data={fullYearSplit} />',
        children: (
          <ComparisonChartBlock
            title="2026 平日與週末比較"
            series={["平日", "週末"]}
            unit=" 天"
            data={fullYearSplit}
          />
        ),
      },
      {
        name: "CalendarBlock",
        title: "行程月曆",
        wide: true,
        stretch: true,
        sample:
          '<CalendarBlock defaultDate="2026-12-13" events={[{id:"dinner",date:"2026-12-13",time:"18:30",title:"家庭聚餐"}]} />',
        children: <CalendarBlock defaultDate="2026-12-13" events={schedule} />,
      },
      {
        name: "ChartBlock",
        title: "日曆統計",
        wide: true,
        stretch: true,
        sample: '<ChartBlock title="2026 週末天數" unit=" 天" periods={periods} />',
        children: (
          <ChartBlock
            title="2026 週末天數"
            unit=" 天"
            periods={[
              { label: "上半年", data: halfYear },
              { label: "下半年", data: weekends.slice(6) },
            ]}
          />
        ),
      },
      {
        name: "ChecklistBlock",
        title: "物品清單",
        stretch: true,
        sample: '<ChecklistBlock title="野餐準備" items={items} onChange={setItems} />',
        children: <PackingList />,
      },
      {
        name: "MembersBlock",
        title: "成員",
        stretch: true,
        sample:
          '<MembersBlock members={members} roles={["管理員","成員","訪客"]} onRoleChange={updateRole} />',
        children: <Household />,
      },
      {
        name: "EventBlock",
        title: "行程編輯",
        wide: true,
        stretch: true,
        sample:
          '<EventBlock initial={{title:"家庭聚餐", date:"2026-12-13", time:"18:30", color:"#0EA5E9"}} onSave={saveEvent} />',
        children: <EditEvent />,
      },
      {
        name: "SettingsBlock",
        title: "空間偏好設定",
        wide: true,
        stretch: true,
        sample: "<SettingsBlock />",
        children: <SettingsBlock />,
      },
      {
        name: "AuthCardBlock",
        title: "成員登入卡片",
        stretch: true,
        sample: "<AuthCardBlock />",
        children: <AuthCardBlock />,
      },
      {
        name: "WelcomeScreen",
        title: "家庭首頁（成員）",
        wide: true,
        stretch: true,
        sample: "<WelcomeScreen theme={theme} onThemeChange={setTheme} memberLinks={memberLinks} />",
        children: (
          <WelcomeScreen
            embedded
            theme={theme}
            onThemeChange={setTheme}
            memberLinks={workspaceNavItems.map(({ href, label }) => ({ href, label }))}
          />
        ),
      },
      {
        name: "LoginScreen",
        title: "極簡登入頁面",
        wide: true,
        stretch: true,
        sample: '<LoginScreen homeHref="/" successHref="/calendar" />',
        children: <LoginScreen embedded registrationHref="/register" />,
      },
      {
        name: "SetupWizard",
        title: "步驟式帳號設定",
        wide: true,
        stretch: true,
        sample: "<SetupWizard stepIndex={step} totalSteps={2} title={title}>{children}</SetupWizard>",
        children: <SetupWizardExample />,
      },
    ],
  });
  groups.push({
    id: "foundations",
    title: "設計規範",
    icon: "design-services-outline",
    examples: [
      {
        name: "Typography",
        title: "字體與行高",
        wide: true,
        stretch: true,
        sample: "",
        children: <DesignGuide topic="type" />,
      },
      {
        name: "Palette",
        title: "色票",
        wide: true,
        stretch: true,
        sample: "",
        children: <DesignGuide topic="palette" />,
      },
      {
        name: "Spacing",
        title: "間距與版面",
        stretch: true,
        sample: "",
        children: <DesignGuide topic="space" />,
      },
      {
        name: "Sizing",
        title: "尺寸與圓角",
        stretch: true,
        sample: "",
        children: <DesignGuide topic="controls" />,
      },
      {
        name: "States",
        title: "元件狀態",
        stretch: true,
        sample: "",
        children: <DesignGuide topic="states" />,
      },
      {
        name: "Interaction",
        title: "互動與無障礙",
        stretch: true,
        sample: "",
        children: <DesignGuide topic="behavior" />,
      },
    ],
  });
  return groups.map((group) => {
    const href = group.id === "basics" ? "/ui" : `/ui?category=${group.id}`;
    const counts = new Map<string, number>();
    const examples = group.examples.map((example) => {
      const occurrence = (counts.get(example.name) ?? 0) + 1;
      counts.set(example.name, occurrence);
      const slug = occurrence === 1 ? example.name : `${example.name}-${occurrence}`;
      return {
        ...example, slug,
        href: `/ui?category=${group.id}&example=${slug}`,
        heavy: group.id === "blocks" || group.id === "charts",
      };
    });
    return { ...group, examples, href };
  });
}
