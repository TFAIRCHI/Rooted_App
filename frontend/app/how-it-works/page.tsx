import { HowItWorks } from "../../components/public/platform-tour/page";
import { marketingPages } from "../../lib/marketing";
import { publicMetadata } from "../../lib/public-metadata";

const page = marketingPages.find(item => item.href === "/how-it-works")!;
export const metadata = publicMetadata(page.title, page.description, page.href);
export default function Page() { return <HowItWorks />; }
