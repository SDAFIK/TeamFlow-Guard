import Link from "next/link";
import styles from "./sample.module.css";

export const metadata = { title: "Sample workspace | TeamFlow Guard" };

export default function SampleWorkspace() {
  return <main id="main" className={styles.page}>
    <header><p>TeamFlow Guard · Fictional sample · Read only</p>
      <h1>Checkout release</h1>
      <p>The login build failed. Follow its dependency chain to see which work needs attention.</p>
    </header>
    <section aria-labelledby="tasks"><h2 id="tasks">Trace a task</h2>
      <p>Select a task to inspect the saved scenario.</p>
      <details open><summary>Login build · Blocked</summary><p>The sample CI check failed after a session change. Checkout integration depends on a passing login build.</p></details>
      <details><summary>Checkout integration · Waiting on login</summary><p>Depends on the login build. A delay here could delay checkout testing. The sample contains no direct failure on checkout.</p></details>
      <details><summary>Checkout tests · Downstream</summary><p>Dependency path: Login build → Checkout integration → Checkout tests.</p></details>
      <details><summary>Catalog update · Independent</summary><p>The catalog update has no dependency on login and can continue.</p></details>
    </section>
    <section><h2>Inspect a recovery proposal</h2>
      <details><summary>Review independent work first</summary><p><strong>Current plan:</strong> Review checkout integration first.</p><p><strong>Proposed plan:</strong> Review the catalog update while login is blocked.</p><p>A lead would review this proposal before changing a live plan. This example is read only.</p></details>
    </section>
    <Link href="/login" prefetch={false}>Return to sign-in and check live access →</Link>
  </main>;
}
