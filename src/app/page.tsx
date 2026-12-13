import {
  FamilyWorkspace,
  LandingHero,
  LandingSection,
  LandingShell,
  SiteFooter,
  type FooterColumn,
} from "@/components/ui";
import { weekends } from "./ui/calendar";

const workspaceEvents = [
  { id: "birthday", date: "2026-11-22", time: "11:30", title: "家庭午餐", place: "老街餐廳" },
  { id: "park", date: "2026-12-13", time: "09:30", title: "家庭野餐", place: "河濱公園" },
  { id: "library", date: "2026-12-13", time: "15:00", title: "圖書館還書", place: "市立圖書館" },
  { id: "dinner", date: "2026-12-13", time: "18:30", title: "家庭聚餐", place: "家中餐廳" },
  { id: "walk", date: "2026-12-19", time: "10:00", title: "公園散步", place: "大安森林公園" },
  { id: "books", date: "2026-12-26", time: "14:00", title: "採買年貨", place: "南門市場" },
];

const workspaceTasks = [
  { id: "water", label: "水壺", done: true },
  { id: "lunch", label: "餐盒", done: false },
  { id: "mat", label: "野餐墊", done: false },
  { id: "jacket", label: "薄外套", done: false },
];

const workspaceMembers = [
  { id: "lin", name: "林家豪", role: "管理員" },
  { id: "an", name: "小安", src: "/ui/aidan.svg", role: "成員" },
  { id: "qing", name: "小晴", src: "/ui/luis.svg", role: "成員" },
];

const footerColumns: readonly FooterColumn[] = [
  {
    heading: "功能",
    links: [
      { label: "今日總覽", href: "#workspace" },
      { label: "家庭記帳", href: "#accounting" },
      { label: "事件行事曆", href: "#schedule" },
      { label: "家庭成員", href: "#members" },
    ],
  },
  {
    heading: "日常情境",
    links: [
      { label: "日常收支", href: "#accounting" },
      { label: "週末出遊", href: "#workspace" },
      { label: "聚餐排程", href: "#schedule" },
      { label: "行前提醒", href: "#members" },
    ],
  },
  {
    heading: "關於",
    links: [
      { label: "隱私權政策", href: "#footer" },
      { label: "服務條款", href: "#footer" },
      { label: "聯絡我們", href: "#footer" },
    ],
  },
];

export default function HomePage() {
  return (
    <LandingShell
      brand="Hearth"
      loginLabel="登入"
      loginHref="/login"
      footer={
        <SiteFooter
          brand="Hearth"
          wordmark="Hearth"
          tagline="為家人打造的日常記帳與事件行事曆空間，集中整理家庭收支、行程安排與日常提醒。"
          columns={footerColumns}
          copyright="© 2026 Hearth"
          legalLinks={[
            { label: "隱私權政策", href: "#footer" },
            { label: "服務條款", href: "#footer" },
          ]}
        />
      }
    >
      <LandingHero
        title={"家的記帳與行事曆\n在同一個空間對齊"}
        description="在 Hearth 共同管理家庭收支、事件行事曆與日常分工，打開就能掌握今天的帳目與行程。"
        primaryAction={{ label: "開始使用", href: "#workspace" }}
        workspace={
          <FamilyWorkspace
            spaceName="林家"
            defaultDate="2026-12-13"
            events={workspaceEvents}
            tasks={workspaceTasks}
            members={workspaceMembers}
            yearlySeries={weekends}
          />
        }
      />

      <LandingSection id="schedule" label="行程區塊" tone="default" />
      <LandingSection id="accounting" label="記帳區塊" tone="accent" />
      <LandingSection id="members" label="成員區塊" tone="subtle" />
    </LandingShell>
  );
}
