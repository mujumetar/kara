
  import { createRoot } from "react-dom/client";
  import { BrowserRouter } from "react-router-dom";
  import { AppProvider } from "./context/AppContext";
  import App from "./app/App.tsx";
  import "./styles/index.css";
  import { stashPayloadFromUrl } from "./app/pages/admin/importPayload";

  // Must run before the router can redirect (e.g. admin login) and drop the #sn= data
  stashPayloadFromUrl();

  createRoot(document.getElementById("root")!).render(
    <BrowserRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  );
  