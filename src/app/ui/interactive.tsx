import { evaluatePassword } from "@/domain/account-fields";
import { weekends } from "./fixtures/weekends";
import { useRef, useState } from "react";
import {
  Avatar,
  BarChart,
  Badge,
  ChecklistBlock,
  ChoiceList,
  DataTable,
  MembersBlock,
  EventBlock,
  EmptyState,
  Skeleton,
  type SkeletonLayout,
  PasswordStrength,
  SetupWizard,
  WheelPicker,
  type Member,
  type Task,
  type EventValues,
  type TableVariant,
  Button,
  Card,
  CardDateBadge,
  CardRow,
  Checkbox,
  Dialog,
  FormActions,
  ConfirmDialog,
  Drawer,
  NotificationList,
  type NotificationItem,
  SystemOverview,
  type Notify,
  Switch,
  Select,
  Form,
  Icon,
  IconButton,
  Pagination,
  Progress,
  RadioGroup,
  SearchField,
  SegmentedControl,
  type Size,
  Stack,
  Text,
  TextField,
} from "@/components/ui";

type Props = { size: Size };

export function PackingForm({ size }: Props) {
  const [item, setItem] = useState("");
  const [list, setList] = useState<string[]>([]);
  return (
    <Form
      label="打包清單"
      onSubmit={(event) => {
        event.preventDefault();
        if (!item.trim()) return;
        setList([...list, item.trim()]);
        setItem("");
      }}
      onReset={() => {
        setList([]);
        setItem("");
      }}
    >
      <TextField
        label="攜帶物品"
        name="item"
        value={item}
        size={size}
        placeholder="例如保溫瓶"
        onChange={(e) => setItem(e.target.value)}
        required
      />
      <Stack direction="row" gap={8}>
        <Button type="submit" size={size} disabled={!item.trim()}>
          加入清單
        </Button>
        <Button type="reset" variant="ghost" size={size}>
          清空
        </Button>
      </Stack>
      {list.length > 0 && <Text>{list.join("、")}</Text>}
    </Form>
  );
}

export function IconButtons({ size }: Props) {
  const [saved, setSaved] = useState(true);
  const [favorite, setFavorite] = useState(false);
  const [remind, setRemind] = useState(false);
  return (
    <Stack direction="row" justify="center">
      <IconButton
        label="加入收藏"
        size={size}
        icon={favorite ? "favorite" : "favorite-outline"}
        aria-pressed={favorite}
        onClick={() => setFavorite(!favorite)}
        variant="outline"
      />
      <IconButton
        label="加入書籤"
        size={size}
        icon={saved ? "bookmark" : "bookmark-outline"}
        aria-pressed={saved}
        onClick={() => setSaved(!saved)}
      />
      <IconButton
        label="開啟提醒"
        size={size}
        icon={remind ? "notifications" : "notifications-outline"}
        aria-pressed={remind}
        onClick={() => setRemind(!remind)}
      />
    </Stack>
  );
}

export function TextInput({ size }: Props) {
  const [value, setValue] = useState("家庭聚餐");
  return (
    <TextField
      label="行程名稱"
      value={value}
      size={size}
      onChange={(e) => setValue(e.target.value)}
      error={value.trim() ? undefined : "請輸入行程名稱。"}
    />
  );
}

export function Search({ size }: Props) {
  const [value, change] = useState("");
  const matches = ["家庭聚餐", "圖書館借書", "公園野餐"].filter((item) =>
    item.includes(value.trim()),
  );
  return (
    <Stack gap={8}>
      <SearchField label="搜尋行程" value={value} onChange={change} size={size} />
      {value && (
        <Text muted small>
          {matches.join("、") || "找不到行程。"}
        </Text>
      )}
    </Stack>
  );
}

export function Segments({ size }: Props) {
  const [period, setPeriod] = useState("week");
  const [view, setView] = useState("calendar");
  return (
    <Stack direction="row" gap={12} justify="center">
      <SegmentedControl
        label="顯示範圍"
        size={size}
        value={period}
        onChange={setPeriod}
        options={[
          { label: "日", value: "day" },
          { label: "週", value: "week" },
          { label: "月", value: "month" },
        ]}
      />
      <SegmentedControl
        label="檢視方式"
        size={size}
        value={view}
        onChange={setView}
        options={[
          { label: "行事曆", value: "calendar", icon: "calendar-month-outline" },
          { label: "清單", value: "list", icon: "data-table-outline" },
          { label: "圖表", value: "chart", icon: "bar-chart" },
        ]}
      />
    </Stack>
  );
}

export function Radios({ size }: Props) {
  const [value, setValue] = useState("family");
  return (
    <RadioGroup
      label="分享對象"
      value={value}
      size={size}
      onChange={setValue}
      options={[
        { label: "所有成員", value: "family" },
        { label: "僅自己", value: "private" },
      ]}
    />
  );
}

export function Pages({ size }: Props) {
  const [page, setPage] = useState(1);
  const days = ["週一", "週二", "週三", "週四", "週五", "週六", "週日"];
  return (
    <Stack gap={8} align="center">
      <Text>{days[page - 1]}</Text>
      <Pagination pages={days.length} page={page} onChange={setPage} size={size} />
    </Stack>
  );
}

export function Checklist({ size }: Props) {
  const tasks = ["水壺", "餐具", "野餐墊"];
  const [packed, setPacked] = useState(tasks.slice(0, 1));
  return (
    <Stack gap={4}>
      <Progress label="野餐準備" size={size} max={tasks.length} value={packed.length} />
      <Stack direction="row" gap={12}>
        {tasks.map((task) => (
          <Checkbox
            key={task}
            label={task}
            checked={packed.includes(task)}
            onChange={(e) =>
              setPacked(
                e.target.checked ? [...packed, task] : packed.filter((item) => item !== task),
              )
            }
          />
        ))}
      </Stack>
    </Stack>
  );
}

const sampleTime = Date.parse("2026-12-15T17:00:00+08:00");

export function SystemOverviewExample({ notify }: { notify: Notify }) {
  const [offline, setOffline] = useState(false);
  const [at, setTime] = useState(sampleTime);
  const [records, setRecords] = useState(() => [
    { kind: "manual", at: sampleTime - 3_600_000, bytes: 20480, verified: true },
    { kind: "daily", at: sampleTime - 14 * 3_600_000, bytes: 19800, verified: true },
    { kind: "daily", at: sampleTime - 38 * 3_600_000, bytes: 16384, verified: true },
  ]);
  return (
    <Stack fullWidth gap={8} align="stretch">
      <Switch label="模擬離線" checked={offline} onChange={(event) => setOffline(event.target.checked)} />
      <SystemOverview
        status={{
          at, zone: "Asia/Taipei", mode: "boot", atlas: false, webStarted: sampleTime - 172800000,
          dataBytes: 819200, indexBytes: 102400, freeBytes: 1073741824,
          next: sampleTime + 36_000_000, due: false, ready: true, path: "D:\\Test-Backups",
          failure: null, records, limits: { daily: 14, manual: 10 },
        }}
        stale={offline ? "offline" : null}
        onRefresh={() => {
          setOffline(false);
          setTime(at + 60000);
        }}
        onBackup={() => {
          const next = at + 60000;
          setRecords([{ kind: "manual", at: next, bytes: 20480, verified: true }, ...records]);
          setTime(next);
          notify("已加入示範紀錄，未寫入主機。", "success");
        }}
      />
    </Stack>
  );
}

export function ConfirmExample({ size, notify }: Props & { notify: Notify }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  return (
    <Stack direction="row" gap={8}>
      <Button size={size} variant="secondary" aria-haspopup="dialog" onClick={() => setLeaving(true)}>
        離開編輯
      </Button>
      <ConfirmDialog
        title="離開編輯？"
        message="草稿只保留在目前分頁。"
        tone="warning"
        confirmLabel="捨棄並離開"
        open={leaving}
        onClose={() => setLeaving(false)}
        onConfirm={() => setLeaving(false)}
        onSaveDraft={() => {
          setLeaving(false);
          notify("已示範儲存草稿");
          return true;
        }}
      />
      <Button size={size} variant="secondary" tone="danger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        刪除行程
      </Button>
      <ConfirmDialog
        title="刪除行程"
        message="確定刪除「家庭聚餐」嗎？"
        confirmLabel="確認刪除"
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          notify("已刪除示範行程");
        }}
      />
    </Stack>
  );
}

export function DialogExample({ size, notify }: Props & { notify: Notify }) {
  const [open, setOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  return (
    <Stack align="center">
      <Button size={size} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        查看邀請
      </Button>
      <Dialog title="家庭聚餐" open={open} onClose={() => setOpen(false)}>
        <Stack gap={24}>
          <Text>{joined ? "要取消參加週日的家庭聚餐嗎？" : "要參加週日的家庭聚餐嗎？"}</Text>
          <FormActions
            onCancel={() => setOpen(false)}
            submitLabel={joined ? "取消參加" : "確認參加"}
            onConfirm={() => {
              setJoined(!joined);
              setOpen(false);
              notify(joined ? "已取消參加家庭聚餐" : "已接受家庭聚餐邀請", joined ? "info" : "success");
            }}
          />
        </Stack>
      </Dialog>
    </Stack>
  );
}

export function DrawerExample({ size, notify }: Props & { notify: Notify }) {
  const [side, setSide] = useState<"left" | "right" | "bottom">("right");
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState({ enabled: true, when: "15" });
  const [draft, setDraft] = useState(settings);
  const [kept, setKept] = useState<typeof settings>();
  const [leaving, setLeaving] = useState(false);
  function close() {
    if (draft.enabled !== settings.enabled || draft.when !== settings.when) setLeaving(true);
    else setOpen(false);
  }
  return (
    <Stack direction="row" justify="center" gap={8}>
      {(["left", "right", "bottom"] as const).map((position) => (
        <Button
          key={position}
          variant="secondary"
          size={size}
          aria-haspopup="dialog"
          onClick={() => {
            setDraft(kept ?? settings);
            setSide(position);
            setOpen(true);
          }}
        >
          {{ left: "左側", right: "右側", bottom: "底部" }[position]}
        </Button>
      ))}
      <Drawer
        title="提醒設定"
        side={side}
        open={open}
        width={side === "bottom" ? undefined : 416}
        onClose={close}
        footer={
          <FormActions
            onCancel={close}
            submitLabel="儲存"
            onConfirm={() => {
              setSettings(draft);
              setKept(undefined);
              setOpen(false);
              notify("已儲存提醒設定", "success");
            }}
          />
        }
      >
        <Stack gap={16}>
          <Switch
            label="行前提醒"
            checked={draft.enabled}
            onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
          />
          <Select
            label="提醒時間"
            disabled={!draft.enabled}
            value={draft.when}
            onChange={(when) => when && setDraft({ ...draft, when })}
            options={[
              { label: "提前 15 分鐘", value: "15" },
              { label: "提前 30 分鐘", value: "30" },
              { label: "提前 1 小時", value: "60" },
            ]}
          />
        </Stack>
      </Drawer>
      <ConfirmDialog
        title="離開提醒設定？"
        message="可在這個範例中繼續編輯草稿。"
        open={leaving}
        confirmLabel="捨棄並離開"
        tone="warning"
        onClose={() => setLeaving(false)}
        onConfirm={() => {
          setKept(undefined);
          setLeaving(false);
          setOpen(false);
        }}
        onSaveDraft={() => {
          setKept(draft);
          setLeaving(false);
          setOpen(false);
          return true;
        }}
      />
    </Stack>
  );
}

export function PackingList() {
  const [items, update] = useState<Task[]>([
    { id: "water", label: "水壺", done: true },
    { id: "lunch", label: "餐盒", done: false },
    { id: "mat", label: "野餐墊", done: false },
  ]);
  return <ChecklistBlock title="野餐準備" items={items} onChange={update} />;
}

export function Household() {
  const [people, setPeople] = useState<Member[]>([
    { id: "an", name: "小安", src: "/ui/aidan.svg", role: "成員" },
    { id: "lin", name: "林家豪", role: "管理員" },
    { id: "qing", name: "小晴", src: "/ui/luis.svg", role: "成員" },
  ]);
  return (
    <MembersBlock
      members={people}
      roles={["管理員", "成員", "訪客"]}
      onRoleChange={(id, role) => setPeople(people.map((p) => (p.id === id ? { ...p, role } : p)))}
    />
  );
}

export function EditEvent() {
  const [event, save] = useState<EventValues>({
    title: "家庭聚餐",
    date: "2026-12-13",
    time: "18:30",
    color: "#0EA5E9",
  });
  return <EventBlock initial={event} onSave={save} />;
}

export function InteractiveTable({ size }: Props) {
  const [variant, setVariant] = useState<TableVariant>("default");
  return (
    <Stack gap={12}>
      <Stack direction="row">
        <SegmentedControl
          label="表格樣式"
          size="sm"
          value={variant}
          onChange={setVariant}
          options={[
            { label: "預設", value: "default" },
            { label: "斑馬紋", value: "striped" },
            { label: "格線", value: "bordered" },
            { label: "緊湊", value: "compact" },
          ]}
        />
      </Stack>
      <DataTable
        caption="週末行程"
        size={size}
        variant={variant}
        sortable
        columnToggle
        columns={[
          { id: "title", label: "行程", hideable: false },
          { id: "date", label: "日期" },
          { id: "place", label: "地點" },
          { id: "people", label: "人數", numeric: true },
          { id: "status", label: "狀態" },
        ]}
        rows={[
          {
            id: "picnic",
            cells: [
              "河濱野餐",
              "2026-12-13",
              "河濱公園",
              "4 人",
              <Badge key="status" size="sm" tone="success">
                已確認
              </Badge>,
            ],
            sortValues: ["河濱野餐", "2026-12-13", "河濱公園", 4, "已確認"],
          },
          {
            id: "library",
            cells: [
              "圖書館還書",
              "2026-12-13",
              "市立圖書館",
              "2 人",
              <Badge key="status" size="sm" tone="info">
                進行中
              </Badge>,
            ],
            sortValues: ["圖書館還書", "2026-12-13", "市立圖書館", 2, "進行中"],
          },
          {
            id: "dinner",
            cells: [
              "家庭聚餐",
              "2026-12-13",
              null,
              "6 人",
              <Badge key="status" size="sm" tone="warning">
                待確認
              </Badge>,
            ],
            sortValues: ["家庭聚餐", "2026-12-13", null, 6, "待確認"],
          },
          {
            id: "walk",
            cells: [
              "公園散步",
              "2026-12-19",
              "大安森林公園",
              "3 人",
              <Badge key="status" size="sm" tone="success">
                已確認
              </Badge>,
            ],
            sortValues: ["公園散步", "2026-12-19", "大安森林公園", 3, "已確認"],
          },
        ]}
      />
    </Stack>
  );
}

const skeletonOptions = [
  { label: "明細", value: "list" },
  { label: "行事曆", value: "calendar" },
  { label: "圖表", value: "chart" },
  { label: "個人資料", value: "profile" },
  { label: "總覽", value: "summary" },
] as const;

export function SkeletonExample() {
  const [layout, setLayout] = useState<SkeletonLayout>("list");
  const selected = skeletonOptions.find((item) => item.value === layout);
  return (
    <Stack gap={16}>
      <Select
        size="sm"
        label="骨架版面"
        options={skeletonOptions}
        value={layout}
        onChange={(value) => {
          const next = skeletonOptions.find((item) => item.value === value);
          if (next) setLayout(next.value);
        }}
      />
      <Skeleton variant={layout} label={`正在載入${selected?.label}`} />
    </Stack>
  );
}

export function EmptyResults({ size }: Props) {
  const search = useRef<{ focus: () => void }>(null);
  const [query, setQuery] = useState("聚餐");
  const events = ["河濱野餐", "圖書館還書"].filter((title) => title.includes(query.trim()));
  return (
    <Stack gap={16}>
      <SearchField ref={search} label="搜尋行程標題" size={size} value={query} onChange={setQuery} />
      {events.length ? events.map((title) => <Text key={title}>{title}</Text>) : (
        <EmptyState
          title="找不到符合的行程"
          icon="search"
          action={<Button variant="outline" size={size} onClick={() => {
            setQuery("");
            search.current?.focus();
          }}>清除篩選</Button>}
        />
      )}
    </Stack>
  );
}

export function CardGallery() {
  const [details, setDetails] = useState(false);
  const [reminder, setReminder] = useState(false);
  const [scope, setScope] = useState<"family" | "admin">("family");
  const [checked, setChecked] = useState<string[]>(["water", "mat"]);
  const tasks = [
    { id: "water", label: "保溫水壺" },
    { id: "lunch", label: "手工餐盒" },
    { id: "mat", label: "野餐墊" },
    { id: "jacket", label: "防風薄外套" },
  ];

  function toggle(id: string) {
    setChecked((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <Stack gap={16}>
      <CardRow columns={2}>
        <Card
          variant="default"
          image={{ src: "/ui/picnic-cover.jpg", alt: "河濱公園晨光草坪野餐籃、保溫瓶與橘子" }}
          mediaAspect="wide"
          title="河濱公園週末野餐"
          subtitle="週日 09:30 – 11:30，河濱公園草坪區"
          action={
            <Badge size="sm" tone="success">
              已確認
            </Badge>
          }
          footer={
            <>
              <Stack direction="row" gap={8}>
                <Avatar name="小安" src="/ui/aidan.svg" size="sm" />
                <Avatar name="林家豪" size="sm" />
                <Avatar name="小晴" src="/ui/luis.svg" size="sm" />
              </Stack>
              <Button
                size="sm"
                variant="outline"
                aria-expanded={details}
                onClick={() => setDetails(!details)}
              >
                {details ? "收合詳情" : "查看詳情"}
              </Button>
            </>
          }
        >
          {details && <Text>在南門集合。午餐後去市立圖書館還書。</Text>}
        </Card>

        <Card
          variant="elevated"
          splitHorizontal
          title="2026 年週末"
          metric={{ value: "104", unit: "天" }}
          meta={[
            { label: "平日", value: "261 天" },
            { label: "每月週末", value: "8 – 10 天" },
          ]}
        >
          <BarChart title="每月週末天數" size="sm" data={weekends} unit=" 天" />
        </Card>
      </CardRow>

      <CardRow columns={2}>
        <Card
          variant="default"
          orientation="horizontal"
          media={<Avatar name="小安" src="/ui/aidan.svg" size="lg" />}
          title="小安"
          action={
            <Badge size="sm" tone="info">
              成員
            </Badge>
          }
          tags={[
            { label: "行程規劃" },
            { label: "野餐採買" },
          ]}
          meta={[
            { label: "聯絡電話", value: "0912-345-678" },
            { label: "12 月行程", value: "5 筆" },
          ]}
        />

        <Card
          variant="subtle"
          title="出遊行前準備"
          action={
            <Badge
              size="sm"
              tone={checked.length === tasks.length ? "success" : "warning"}
            >
              {checked.length === tasks.length ? "已完成" : "準備中"}
            </Badge>
          }
        >
          <Progress
            label="打包進度"
            size="sm"
            value={checked.length}
            max={tasks.length}
          />
          <Stack gap={8}>
            {tasks.map((task) => (
              <Checkbox
                key={task.id}
                size="sm"
                label={task.label}
                checked={checked.includes(task.id)}
                onChange={() => toggle(task.id)}
              />
            ))}
          </Stack>
        </Card>
      </CardRow>

      <CardRow columns={2}>
        <Card
          variant="interactive"
          padding={16}
          title="成員可編輯"
          subtitle="所有成員都能新增、修改行程。"
          selected={scope === "family"}
          onClick={() => setScope("family")}
          action={scope === "family" && <Icon name="check" />}
        />
        <Card
          variant="interactive"
          padding={16}
          title="僅管理員可編輯"
          subtitle="其他成員只能查看行程。"
          selected={scope === "admin"}
          onClick={() => setScope("admin")}
          action={scope === "admin" && <Icon name="check" />}
        />
      </CardRow>

      <CardRow columns={2}>
        <Card
          variant="outline"
          padding={16}
          leading={<CardDateBadge month="12月" day={16} />}
          title="外婆生日"
          subtitle="12 月 16 日，全天"
          footer={<Text>提前預訂水果蛋糕</Text>}
        />
        <Card
          variant={reminder ? "accent" : "dashed"}
          padding={16}
          title={reminder ? "取消蛋糕提醒" : "設定蛋糕提醒"}
          subtitle="12 月 15 日 17:00"
          selected={reminder}
          onClick={() => setReminder(!reminder)}
        />
      </CardRow>
    </Stack>
  );
}

const sampleNotifications: readonly NotificationItem[] = [
  {
    id: "picnic",
    title: "河濱野餐即將開始",
    timeAgo: "5 分鐘前",
    description: "今日 09:30 於河濱公園草坪區，記得攜帶野餐墊、保溫水壺與餐盒。",
    unread: true,
  },
  {
    id: "dinner",
    title: "家庭聚餐與年終行程討論",
    timeAgo: "38 分鐘前",
    description: "小安更新了今日 18:00 家中餐廳備註，請確認過年返鄉車票與圍爐菜單分工。",
    unread: true,
  },
  {
    id: "birthday",
    title: "外婆生日準備提醒",
    timeAgo: "昨天",
    description: "12/16 全天活動，提醒提前預訂水果蛋糕並確認聚會時間。",
    unread: false,
  },
];

export function NotificationListExample() {
  const [items, setItems] = useState<readonly NotificationItem[]>(sampleNotifications);
  return (
    <Stack gap={12}>
      <NotificationList
        items={items}
        defaultFilter="unread"
        onItemClick={(id) =>
          setItems((prev) =>
            prev.map((item) => (item.id === id ? { ...item, unread: false } : item)),
          )
        }
        onDismiss={(id) => setItems((prev) => prev.filter((item) => item.id !== id))}
        onMarkAllRead={() =>
          setItems((prev) => prev.map((item) => ({ ...item, unread: false })))
        }
        onClearRead={() => setItems((prev) => prev.filter((item) => item.unread))}
      />
      {items.length === 0 && (
        <Button size="sm" variant="outline" onClick={() => setItems(sampleNotifications)}>
          載入範例通知
        </Button>
      )}
    </Stack>
  );
}

export function PasswordStrengthExample({ size }: Props) {
  const [password, setPassword] = useState("Hearth2026");
  const [confirm, setConfirm] = useState("Hearth2026");
  const validPassword = evaluatePassword(password).valid;
  const mismatch = confirm.length > 0 && confirm !== password;
  return (
    <Stack gap={24} fullWidth>
      <Stack gap={16} fullWidth>
        <TextField
          label="新密碼"
          type="password"
          revealable
          valid={validPassword}
          size={size}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextField
          label="確認密碼"
          type="password"
          revealable
          valid={validPassword && confirm.length > 0 && !mismatch}
          error={mismatch ? "兩次密碼輸入不一致。" : undefined}
          size={size}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </Stack>
      <PasswordStrength value={password} />
    </Stack>
  );
}

export function ChoiceListExample() {
  const [value, setValue] = useState("男性");
  return (
    <ChoiceList
      label="性別"
      value={value}
      onChange={setValue}
      options={[
        { value: "女性", label: "女性", description: "僅供個人帳號記錄。" },
        { value: "男性", label: "男性", description: "僅供個人帳號記錄。" },
        { value: "其他", label: "其他", description: "僅供個人帳號記錄。" },
        { value: "不透露", label: "不透露", description: "略過填寫性別資訊。" },
      ]}
    />
  );
}

export function WheelPickerExample() {
  const [age, setAge] = useState(25);
  return <WheelPicker label="年齡" value={age} min={1} max={120} unit="歲" onChange={setAge} />;
}

export function SetupWizardExample() {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [age, setAge] = useState(25);
  const [gender, setGender] = useState("不透露");
  const steps = [
    {
      title: "你的年齡是？",
      content: <WheelPicker label="年齡" value={age} min={1} max={120} unit="歲" onChange={setAge} />,
    },
    {
      title: "你的性別是？",
      content: (
        <ChoiceList
          label="性別"
          value={gender}
          onChange={setGender}
          options={[
            { value: "女性", label: "女性" },
            { value: "男性", label: "男性" },
            { value: "其他", label: "其他" },
            { value: "不透露", label: "不透露" },
          ]}
        />
      ),
    },
  ];
  const current = steps[step];
  return (
    <SetupWizard
      embedded
      stepIndex={step}
      totalSteps={steps.length}
      direction={direction}
      title={current.title}
      onBack={
        step > 0
          ? () => {
              setDirection("backward");
              setStep(step - 1);
            }
          : undefined
      }
      footer={
        <Button
          fullWidth
          size="lg"
          onClick={() => {
            const next = (step + 1) % steps.length;
            setDirection(next > step ? "forward" : "backward");
            setStep(next);
          }}
        >
          {step === steps.length - 1 ? "完成" : "繼續"}
        </Button>
      }
    >
      {current.content}
    </SetupWizard>
  );
}
