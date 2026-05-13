import AppShell from "@/components/AppShell";
import UploadForm from "./UploadForm";

export default function UploadPage() {
  return (
    <AppShell>
      <div className="container">
        <UploadForm />
      </div>
    </AppShell>
  );
}
