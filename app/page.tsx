import { cookies } from "next/headers";
import { configured, cookieName, valid } from "../lib/auth";
import Workspace from "./workspace";
import Login from "./login";
export default async function Page() {
  const session = (await cookies()).get(cookieName)?.value;
  return valid(session) ? <Workspace /> : <Login setup={!configured()} />;
}
