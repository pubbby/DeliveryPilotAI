import { hosted } from "../lib/db";
import { cookies } from "next/headers";
import { configured, cookieName, valid } from "../lib/auth";
import Workspace from "./workspace";
import Login from "./login";
export default async function Page() {
  const session = (await cookies()).get(cookieName)?.value;
  if (process.env.VERCEL && !process.env.DATABASE_URL)
    return (
      <div className="gate">
        <section className="card">
          Set DATABASE_URL in Vercel and redeploy.
        </section>
      </div>
    );
  try {
    if (await valid(session)) return <Workspace />;
    const setup = !(await configured());
    if (setup && hosted() && (process.env.PILOT_SETUP_KEY?.length ?? 0) < 24)
      return (
        <div className="gate">
          <section className="card">
            Owner setup locked. Configure PILOT_SETUP_KEY or migrate your
            account.
          </section>
        </div>
      );
    return <Login setup={setup} secureSetup={setup && hosted()} />;
  } catch {
    return (
      <div className="gate">
        <section className="card">
          Database unavailable. Check your database connection and retry.
        </section>
      </div>
    );
  }
}
