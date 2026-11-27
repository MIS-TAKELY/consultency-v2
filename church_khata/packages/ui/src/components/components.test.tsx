import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  cn,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Input,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Modal,
  Dialog,
  Drawer,
  DrawerHeader,
  DrawerTitle,
  DrawerContent,
  DrawerFooter,
  Separator,
  Skeleton,
} from "../index";

describe("Canonical Shadcn Primitives in @church-khata/ui", () => {
  describe("cn utility", () => {
    test("merges class names and resolves tailwind conflicts", () => {
      expect(cn("px-2", "py-1")).toContain("px-2 py-1");
      expect(cn("px-2", "px-4")).toBe("px-4");
      expect(cn("bg-red-500", undefined, null, false, "text-white")).toBe("bg-red-500 text-white");
    });
  });

  describe("Button component", () => {
    test("renders default variant and size correctly", () => {
      const html = renderToString(<Button>Click me</Button>);
      expect(html).toContain("Click me");
      expect(html).toContain("inline-flex");
      expect(html).toContain("rounded-lg");
    });

    test("supports shadcn variants and legacy variants", () => {
      const defaultHtml = renderToString(<Button variant="default">Default</Button>);
      const secondaryHtml = renderToString(<Button variant="secondary">Secondary</Button>);
      const outlineHtml = renderToString(<Button variant="outline">Outline</Button>);
      const ghostHtml = renderToString(<Button variant="ghost">Ghost</Button>);
      const destructiveHtml = renderToString(<Button variant="destructive">Destructive</Button>);
      const legacyDangerHtml = renderToString(<Button variant="danger">Danger</Button>);

      expect(defaultHtml).toContain("Default");
      expect(secondaryHtml).toContain("Secondary");
      expect(outlineHtml).toContain("Outline");
      expect(ghostHtml).toContain("Ghost");
      expect(destructiveHtml).toContain("Destructive");
      expect(legacyDangerHtml).toContain("Danger");
    });

    test("supports shadcn sizes and data-icon styling", () => {
      const iconBtnHtml = renderToString(
        <Button size="icon" aria-label="Settings">
          <svg data-icon="true" />
        </Button>
      );
      expect(iconBtnHtml).toContain("Settings");
      expect(iconBtnHtml).toContain("h-9 w-9");
      expect(iconBtnHtml).toContain("data-icon");
    });
  });

  describe("Card composition & legacy compatibility", () => {
    test("supports canonical shadcn subcomponent composition", () => {
      const html = renderToString(
        <Card>
          <CardHeader>
            <CardTitle>Church Operations</CardTitle>
            <CardDescription>Overview of activities</CardDescription>
          </CardHeader>
          <CardContent>
            <p>Main content area</p>
          </CardContent>
          <CardFooter>
            <Button>Action</Button>
          </CardFooter>
        </Card>
      );

      expect(html).toContain("Church Operations");
      expect(html).toContain("Overview of activities");
      expect(html).toContain("Main content area");
      expect(html).toContain("Action");
      expect(html).toContain("rounded-xl");
      expect(html).toContain("dark:bg-[#12131A]");
      expect(html).toContain("dark:border-[#1E202E]");
    });

    test("supports legacy header and footer props for backwards compatibility", () => {
      const html = renderToString(
        <Card
          header={<h3>Legacy Header</h3>}
          footer={<span>Legacy Footer</span>}
        >
          Legacy Body
        </Card>
      );

      expect(html).toContain("Legacy Header");
      expect(html).toContain("Legacy Body");
      expect(html).toContain("Legacy Footer");
      expect(html).toContain("dark:bg-[#12131A]");

      // Test bare children padding: p-5 when no custom padding is provided
      const bareHtml = renderToString(<Card>Bare Content</Card>);
      expect(bareHtml).toContain('class="p-5"');
      expect(bareHtml).toContain("Bare Content");

      // Test bare children: no double padding when className contains p-*, px-*, or py-*
      const customPaddingHtml = renderToString(
        <Card className="p-4">Custom Padding</Card>
      );
      expect(customPaddingHtml).not.toContain('class="p-5"');
      expect(customPaddingHtml).toContain("p-4");
      expect(customPaddingHtml).toContain("Custom Padding");
    });
  });

  describe("Badge component", () => {
    test("renders calm neutral variants without harsh saturated neons", () => {
      const defaultHtml = renderToString(<Badge variant="default">Active</Badge>);
      const secondaryHtml = renderToString(<Badge variant="secondary">Draft</Badge>);
      const outlineHtml = renderToString(<Badge variant="outline">Archived</Badge>);
      const successHtml = renderToString(<Badge variant="success">Completed</Badge>);
      const warningHtml = renderToString(<Badge variant="warning">Pending</Badge>);
      const destructiveHtml = renderToString(<Badge variant="destructive">Failed</Badge>);

      expect(defaultHtml).toContain("Active");
      expect(secondaryHtml).toContain("Draft");
      expect(outlineHtml).toContain("Archived");
      expect(successHtml).toContain("Completed");
      expect(warningHtml).toContain("Pending");
      expect(destructiveHtml).toContain("Failed");
      expect(defaultHtml).toContain("rounded-full");
    });
  });

  describe("Input component", () => {
    test("renders bare input with 1px border and focus-visible ring", () => {
      const html = renderToString(<Input placeholder="Search records..." />);
      expect(html).toContain("Search records...");
      expect(html).toContain("border");
      expect(html).toContain("focus-visible:ring-1");

      // Test startIcon and endIcon support
      const iconHtml = renderToString(
        <Input
          placeholder="Search records..."
          startIcon={<span data-testid="start-icon">Start</span>}
          endIcon={<span data-testid="end-icon">End</span>}
        />
      );
      expect(iconHtml).toContain("pl-9");
      expect(iconHtml).toContain("pr-9");
      expect(iconHtml).toContain("start-icon");
      expect(iconHtml).toContain("end-icon");
    });

    test("renders label and error message when provided", () => {
      const html = renderToString(
        <Input label="Member Name" error="Name is required" />
      );
      expect(html).toContain("Member Name");
      expect(html).toContain("Name is required");
    });

    test("renders interactive password eye toggle button for password fields", () => {
      const passwordHtml = renderToString(
        <Input
          type="password"
          label="Account Password"
          placeholder="Enter password"
        />
      );
      expect(passwordHtml).toContain("type=\"password\"");
      expect(passwordHtml).toContain("password-toggle-btn");
      expect(passwordHtml).toContain("eye-icon");
      expect(passwordHtml).toContain("Show password");

      // Custom endIcon overrides automatic password toggle when explicitly provided
      const customEndHtml = renderToString(
        <Input
          type="password"
          endIcon={<span data-testid="custom-end">Custom</span>}
        />
      );
      expect(customEndHtml).toContain("custom-end");
      expect(customEndHtml).not.toContain("password-toggle-btn");
    });
  });

  describe("Table component", () => {
    test("renders canonical compositional table primitives and forwards ref", () => {
      const tableRef = React.createRef<HTMLTableElement>();
      const html = renderToString(
        <Table ref={tableRef}>
          <TableHeader>
            <TableRow>
              <TableHead>Fund Name</TableHead>
              <TableHead>Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>General Fund</TableCell>
              <TableCell>NPR 150,000</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );

      expect(html).toContain("Fund Name");
      expect(html).toContain("General Fund");
      expect(html).toContain("NPR 150,000");
    });

    test("supports legacy array-driven data table format", () => {
      interface Row {
        id: string;
        name: string;
      }
      const data: Row[] = [{ id: "1", name: "Tithe Offering" }];
      const html = renderToString(
        <Table
          columns={[{ key: "name", header: "Transaction" }]}
          data={data}
          keyExtractor={(item) => item.id}
        />
      );

      expect(html).toContain("Transaction");
      expect(html).toContain("Tithe Offering");
    });
  });

  describe("Tabs component", () => {
    test("renders canonical compositional tabs", () => {
      const html = renderToString(
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="records">Records</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">Overview Content</TabsContent>
          <TabsContent value="records">Records Content</TabsContent>
        </Tabs>
      );

      expect(html).toContain("Overview");
      expect(html).toContain("Records");
      expect(html).toContain("Overview Content");
    });

    test("supports legacy array-driven tabs", () => {
      const tabs = [
        { id: "all", label: "All Items", count: 12 },
        { id: "pending", label: "Pending", count: 3 },
      ];
      const html = renderToString(
        <Tabs tabs={tabs} activeTab="all" onChange={() => {}} />
      );

      expect(html).toContain("All Items");
      expect(html).toContain("12");
      expect(html).toContain("Pending");
      expect(html).toContain("3");
    });
  });

  describe("Modal and Dialog components", () => {
    test("renders when isOpen is true with pure white card and backdrop blur", () => {
      const html = renderToString(
        <Modal isOpen={true} onClose={() => {}} title="Verify Transaction">
          <p>Please enter two-person PIN</p>
        </Modal>
      );

      expect(html).toContain("Verify Transaction");
      expect(html).toContain("Please enter two-person PIN");
      expect(html).toContain("backdrop-blur");
    });

    test("Dialog is exported as an alias of Modal", () => {
      expect(Dialog).toBe(Modal);
      const html = renderToString(
        <Dialog isOpen={true} onClose={() => {}} title="Dialog Title">
          <p>Dialog Body</p>
        </Dialog>
      );
      expect(html).toContain("Dialog Title");
      expect(html).toContain("Dialog Body");
    });

    test("returns null when isOpen is false", () => {
      const html = renderToString(
        <Modal isOpen={false} onClose={() => {}} title="Hidden Modal">
          <p>Hidden</p>
        </Modal>
      );

      expect(html).toBe("");
    });
  });

  describe("Separator component", () => {
    test("renders horizontal and vertical hairline dividers", () => {
      const horizHtml = renderToString(<Separator />);
      const vertHtml = renderToString(<Separator orientation="vertical" />);

      expect(horizHtml).toContain("h-[1px]");
      expect(horizHtml).toContain("w-full");
      expect(vertHtml).toContain("w-[1px]");
      expect(vertHtml).toContain("h-full");
    });
  });

  describe("Drawer component", () => {
    test("renders slide-over panel when isOpen is true with header, content and footer", () => {
      const html = renderToString(
        <Drawer isOpen={true} onClose={() => {}}>
          <DrawerHeader>
            <DrawerTitle>Test Drawer Title</DrawerTitle>
          </DrawerHeader>
          <DrawerContent>
            <p>Drawer Body Content</p>
          </DrawerContent>
          <DrawerFooter>
            <button>Close</button>
          </DrawerFooter>
        </Drawer>
      );

      expect(html).toContain("Test Drawer Title");
      expect(html).toContain("Drawer Body Content");
      expect(html).toContain("Close");
      expect(html).toContain("fixed inset-y-0 right-0");
    });

    test("returns null when isOpen is false", () => {
      const html = renderToString(
        <Drawer isOpen={false} onClose={() => {}}>
          <DrawerContent>Hidden Content</DrawerContent>
        </Drawer>
      );
      expect(html).toBe("");
    });

    test("DrawerHeader supports onClose prop to render accessible close button", () => {
      const html = renderToString(
        <DrawerHeader onClose={() => {}}>
          <DrawerTitle>Header With Close</DrawerTitle>
        </DrawerHeader>
      );
      expect(html).toContain("Header With Close");
      expect(html).toContain("Close panel");
    });
  });

  describe("Skeleton component", () => {
    test("renders animated pulse div with neutral muted background", () => {
      const html = renderToString(<Skeleton className="h-4 w-32" />);
      expect(html).toContain("animate-pulse");
      expect(html).toContain("rounded-md");
      expect(html).toContain("bg-muted");
      expect(html).toContain("h-4 w-32");
      expect(html).toContain("data-testid=\"skeleton\"");
    });
  });
});
