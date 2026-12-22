import { NavLink, Outlet } from "react-router";
import styles from "./Layout.module.css";
import { navigation } from "./navigation";

export function Layout() {
  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <img src="/favicon.svg" alt="" width="34" height="34" />
          <div>
            <div className={styles.suite}>Accountable</div>
            <div className={styles.product}>Support</div>
          </div>
        </div>
        <nav aria-label="Main">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}
            >
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
