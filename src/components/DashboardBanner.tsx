import cityMap from "../assets/illustrations/dashboard.webp";
import { Icon } from "./UI";
import "../styles/dashboard-banner.css";

type Props = {
  title: string;
  userName: string;
  today: string;
  openVisits: () => void;
};

export default function DashboardBanner({ title, userName, today, openVisits }: Props) {
  return (
    <section className="dashboard-banner">
      <div className="dashboard-banner-text">
        <p>{today}</p>
        <h1>{title}</h1>
        <p>أهلًا {userName}، هذا ملخص الشركات والزيارات والمحاضر.</p>
        <button className="primary" onClick={openVisits}>
          <Icon name="tasks" />
          عرض الزيارات
        </button>
      </div>

      {/* The picture is decoration only, so screen readers skip it. */}
      <img src={cityMap} alt="" width={1344} height={366} />
    </section>
  );
}
