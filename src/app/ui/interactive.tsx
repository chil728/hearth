import { evaluatePassword } from "@/domain/account-fields";
import { useState } from "react";
import {
  Avatar,
  Badge,
  ChecklistBlock,
  ChoiceList,
  DataTable,
  MembersBlock,
  EventBlock,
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

export function ConfirmExample({ size, notify }: Props & { notify: Notify }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} variant="danger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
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
    </>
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
  return (
    <Stack direction="row" justify="center" gap={8}>
      {(["left", "right", "bottom"] as const).map((position) => (
        <Button
          key={position}
          variant="secondary"
          size={size}
          aria-haspopup="dialog"
          onClick={() => {
            setDraft(settings);
            setSide(position);
            setOpen(true);
          }}
        >
          {{ left: "左側", right: "右側", bottom: "底部" }[position]}
        </Button>
      ))}
      <Drawer title="提醒設定" side={side} open={open} onClose={() => setOpen(false)}>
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
          <FormActions
            onCancel={() => setOpen(false)}
            submitLabel="儲存"
            onConfirm={() => {
              setSettings(draft);
              setOpen(false);
              notify("已儲存提醒設定", "success");
            }}
          />
        </Stack>
      </Drawer>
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

export function CardGallery({ notify }: { notify: Notify }) {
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
      {/* Row 1: Image + Description Cover Card + Horizontal-Split Card (水平分隔卡片) */}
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
          tags={[
            { label: "出遊聚餐", tone: "info" },
            { label: "3 位成員" },
          ]}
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
                onClick={() => notify("已開啟河濱野餐詳情")}
              >
                查看詳情
              </Button>
            </>
          }
        >
          <Text small>攜帶野餐墊、柑橘水果與輕食餐盒，午後順道前往市立圖書館還書。</Text>
        </Card>

        <Card
          variant="elevated"
          splitHorizontal
          leading={<CardDateBadge month="12月" day={13} />}
          title="2026 週末與日常摘要"
          subtitle="水平分隔卡片：上方重點區、下方明細與進度"
          metric={{
            value: "104",
            unit: "天",
            detail: "2026 全年週末天數，占平年 365 天之 28%",
          }}
          meta={[
            { label: "平日天數", value: "261 天" },
            { label: "每月範圍", value: "8 – 10 天" },
          ]}
          footer={
            <Text small muted>
              依據 2026 實際日曆統計
            </Text>
          }
        >
          <Progress label="週末占比" size="sm" value={104} max={365} />
        </Card>
      </CardRow>

      {/* Row 2: Vertical-Split Profile Card (垂直分隔卡片) + Interactive Checklist Card */}
      <CardRow columns={2}>
        <Card
          variant="default"
          orientation="horizontal"
          media={<Avatar name="小安" src="/ui/aidan.svg" size="lg" />}
          title="小安"
          subtitle="垂直分隔卡片：成員與分工資訊"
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
          subtitle={`已完成 ${checked.length} 項，尚餘 ${tasks.length - checked.length} 項`}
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
          leading={<Icon name="group-outline" />}
          title="與成員共享"
          subtitle="所有成員可檢視、新增並編輯行程"
          selected={scope === "family"}
          onClick={() => setScope("family")}
          footer={
            <Text small muted>
              {scope === "family" ? "目前已套用" : "點擊切換為共享"}
            </Text>
          }
        />

        <Card
          variant="interactive"
          padding={16}
          leading={<Icon name="home-outline" />}
          title="僅限管理員編輯"
          subtitle="成員僅能檢視行事曆，由管理員統一維護"
          selected={scope === "admin"}
          onClick={() => setScope("admin")}
          footer={
            <Text small muted>
              {scope === "admin" ? "目前已套用" : "點擊切換為僅管理員"}
            </Text>
          }
        />
      </CardRow>

      <CardRow columns={3}>
        <Card
          variant="outline"
          padding={16}
          leading={<Icon name="article-outline" />}
          title="線框說明卡"
          subtitle="開放版面與規則摘要"
          footer={
            <Text small muted>
              3 位成員共用
            </Text>
          }
        >
          <Text small>以透明底面與清晰細框承載次要資訊，避免過度堆疊陰影。</Text>
        </Card>

        <Card
          variant="accent"
          padding={16}
          leading={<Icon name="notifications-outline" />}
          title="外婆生日提醒"
          subtitle="2026 年 12 月 16 日"
          metric={{ value: "3", unit: "天後" }}
          footer={<Text small>提前預訂水果蛋糕</Text>}
        />

        <Card
          variant="dashed"
          padding={16}
          leading={<Icon name="add" />}
          title="建立新家庭相簿"
          subtitle="集中整理週末出遊照片與備忘"
          onClick={() => notify("已開啟建立相簿流程", "info")}
          footer={
            <Text small muted>
              點擊新增自訂群組
            </Text>
          }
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
