import { useEffect } from "react";
import { useForm, Control, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCreateRecord,
  useUpdateRecord,
  getListRecordsQueryKey,
  getGetRecordStatsQueryKey,
} from "@workspace/api-client-react";
import type { Record } from "@workspace/api-client-react";
import { recordSchema, RecordFormValues } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

const ADHEAR_AUDIO_OPTIONS = [
  "No sound from device",
  "Distorted or unclear sound",
  "Intermittent sound cutting out",
  "Volume too low even at maximum setting",
  "Feedback/whistling sounds",
];

const ADHEAR_PHYSICAL_OPTIONS = [
  "Device won't turn on",
  "Battery draining too quickly",
  "Visible damage to device",
  "Adhesive not sticking properly",
];

const ADHEAR_CONNECTIVITY_OPTIONS = [
  "Issues with connectivity accessories",
];

const ADHEAR_OTHER_OPTIONS = [
  "Skin irritation where device is worn",
  "Device feels uncomfortable",
  "Other",
];

const ADHEAR_STEPS_ADAPTER = [
  "Changed location of Adhesive Adapter",
  "Cleaning/Checking site of placement for obstructions",
  "Replaced Adhesive Adapter",
];

const ADHEAR_STEPS_PROCESSOR = [
  "Replaced battery",
  "Cleaned device components",
  "Restarted the device",
  "Checking coupling plate (Fixed or Loose)",
  "Other",
];

const ADHEAR_RESOLVED_HOW_OPTIONS = [
  "With guidance",
  "Required service center repair",
  "Referred to Audiologist/Changed fitting parameters",
  "Other",
];

const defaultAdhearValues: RecordFormValues = {
  patientName: "",
  hospitalName: "",
  dob: "",
  phone: "",
  serial: "",
  implant: "ADHEAR",
  issueDescription: "",
  problemFirstOccurred: "",
  occurrenceFrequency: "",
  specificConditions: "",
  skin: [],
  visual: [],
  audio: [],
  physical: [],
  accessory: [],
  connectivity: [],
  steps: [],
  resolved: "",
  resolvedHow: "",
  nextAction: "",
  contactName: "",
  contactEmail: "",
};

// ✅ Outside component — stable identity
function CheckboxGroup({
  control,
  name,
  label,
  options,
}: {
  control: Control<RecordFormValues>;
  name: keyof RecordFormValues;
  label: string;
  options: string[];
}) {
  const values = useWatch({ control, name }) as string[] || [];
  const hasOtherOption = options.includes("Other");
  const otherEntry = values.find((v) => v === "Other" || v.startsWith("Other: "));
  const otherText = otherEntry?.startsWith("Other: ") ? otherEntry.slice(7) : "";
  const showOther = hasOtherOption && !!otherEntry;

  return (
    <FormField
      control={control}
      name={name as any}
      render={() => (
        <FormItem>
          <div className="mb-2">
            <FormLabel className="text-base">{label}</FormLabel>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {options.map((item) => (
              <FormField
                key={item}
                control={control}
                name={name as any}
                render={({ field }) => {
                  const fieldValues = (field.value as string[]) || [];
                  const isChecked = item === "Other"
                    ? fieldValues.some((v) => v === "Other" || v.startsWith("Other: "))
                    : fieldValues.includes(item);
                  return (
                    <FormItem key={item} className="flex flex-row items-center space-x-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={(checked) => {
                            if (item === "Other") {
                              if (checked) {
                                field.onChange([
                                  ...fieldValues.filter((v) => v !== "Other" && !v.startsWith("Other: ")),
                                  "Other",
                                ]);
                              } else {
                                field.onChange(fieldValues.filter((v) => v !== "Other" && !v.startsWith("Other: ")));
                              }
                            } else {
                              checked
                                ? field.onChange([...fieldValues, item])
                                : field.onChange(fieldValues.filter((v) => v !== item));
                            }
                          }}
                        />
                      </FormControl>
                      <FormLabel className="text-sm font-normal">{item}</FormLabel>
                    </FormItem>
                  );
                }}
              />
            ))}
          </div>
          {showOther && (
            <FormField
              control={control}
              name={name as any}
              render={({ field }) => {
                const fieldValues = (field.value as string[]) || [];
                return (
                  <FormItem className="mt-2">
                    <FormLabel className="text-sm">Please specify:</FormLabel>
                    <FormControl>
                      <Textarea
                        className="h-16"
                        placeholder="Enter details..."
                        value={otherText}
                        onChange={(e) => {
                          const text = e.target.value;
                          const withoutOther = fieldValues.filter(
                            (v) => v !== "Other" && !v.startsWith("Other: ")
                          );
                          field.onChange([...withoutOther, text ? `Other: ${text}` : "Other"]);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

// ✅ Outside component — ResolvedHow checkboxes for ADHEAR
function AdhearResolvedHowCheckboxes({ control }: { control: Control<RecordFormValues> }) {
  const resolvedHowValue = (useWatch({ control, name: "resolvedHow" }) as string) || "";
  const selected = resolvedHowValue
    ? resolvedHowValue.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const otherEntry = selected.find((v) => v === "Other" || v.startsWith("Other: "));
  const otherText = otherEntry?.startsWith("Other: ") ? otherEntry.slice(7) : "";
  const showOther = !!otherEntry;

  const toggle = (item: string, onChange: (val: string) => void) => {
    if (item === "Other") {
      const hasOther = selected.some((v) => v === "Other" || v.startsWith("Other: "));
      const withoutOther = selected.filter((v) => v !== "Other" && !v.startsWith("Other: "));
      onChange(hasOther ? withoutOther.join(", ") : [...withoutOther, "Other"].join(", "));
    } else {
      const updated = selected.includes(item)
        ? selected.filter((v) => v !== item)
        : [...selected, item];
      onChange(updated.join(", "));
    }
  };

  return (
    <FormField
      control={control}
      name="resolvedHow"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-base">If YES — how was it resolved?</FormLabel>
          <div className="grid grid-cols-1 gap-y-2 mt-2">
            {ADHEAR_RESOLVED_HOW_OPTIONS.map((item) => {
              const isChecked = item === "Other"
                ? selected.some((v) => v === "Other" || v.startsWith("Other: "))
                : selected.includes(item);
              return (
                <FormItem key={item} className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => toggle(item, field.onChange)}
                    />
                  </FormControl>
                  <FormLabel className="text-sm font-normal">{item}</FormLabel>
                </FormItem>
              );
            })}
          </div>
          {showOther && (
            <FormItem className="mt-2">
              <FormLabel className="text-sm">Please specify:</FormLabel>
              <FormControl>
                <Textarea
                  className="h-16"
                  placeholder="Please specify..."
                  value={otherText}
                  onChange={(e) => {
                    const text = e.target.value;
                    const withoutOther = selected.filter(
                      (v) => v !== "Other" && !v.startsWith("Other: ")
                    );
                    field.onChange([...withoutOther, text ? `Other: ${text}` : "Other"].join(", "));
                  }}
                />
              </FormControl>
            </FormItem>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function AdhearForm({
  editingRecord,
  onCancelEdit,
  onSuccess,
}: {
  editingRecord: Record | null;
  onCancelEdit: () => void;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<RecordFormValues>({
    resolver: zodResolver(recordSchema),
    defaultValues: defaultAdhearValues,
  });

  useEffect(() => {
    if (editingRecord) {
      form.reset({
        patientName: editingRecord.patientName || "",
        hospitalName: (editingRecord as any).hospitalName || "",
        dob: editingRecord.dob || "",
        phone: editingRecord.phone || "",
        serial: editingRecord.serial || "",
        implant: "ADHEAR",
        issueDescription: editingRecord.issueDescription || "",
        problemFirstOccurred: (editingRecord as any).problemFirstOccurred || "",
        occurrenceFrequency: (editingRecord as any).occurrenceFrequency || "",
        specificConditions: (editingRecord as any).specificConditions || "",
        skin: editingRecord.skin || [],
        visual: editingRecord.visual || [],
        audio: editingRecord.audio || [],
        physical: editingRecord.physical || [],
        accessory: editingRecord.accessory || [],
        connectivity: editingRecord.connectivity || [],
        steps: editingRecord.steps || [],
        resolved: editingRecord.resolved || "",
        resolvedHow: editingRecord.resolvedHow || "",
        nextAction: editingRecord.nextAction || "",
        contactName: editingRecord.contactName || "",
        contactEmail: editingRecord.contactEmail || "",
      });
    } else {
      form.reset(defaultAdhearValues);
    }
  }, [editingRecord, form]);

  const createRecord = useCreateRecord({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRecordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecordStatsQueryKey() });
        toast({ title: "ADHEAR record created successfully" });
        form.reset(defaultAdhearValues);
        onSuccess();
      },
      onError: (error) => {
        toast({
          title: "Failed to create record",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const updateRecord = useUpdateRecord({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListRecordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecordStatsQueryKey() });
        toast({ title: "ADHEAR record updated successfully" });
        form.reset(defaultAdhearValues);
        onSuccess();
      },
      onError: (error) => {
        toast({
          title: "Failed to update record",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
      },
    },
  });

  const onSubmit = (data: RecordFormValues) => {
    const payload = { ...data, implant: "ADHEAR" };
    if (editingRecord) {
      updateRecord.mutate({ id: editingRecord.id, data: payload });
    } else {
      createRecord.mutate({ data: payload });
    }
  };

  const isPending = createRecord.isPending || updateRecord.isPending;

  return (
    <Card className="border-primary/20 shadow-md">
      <CardHeader className="bg-primary/5 border-b border-primary/10 flex flex-row items-center justify-between">
        <CardTitle className="text-xl text-primary flex items-center gap-2">
          {editingRecord ? (
            <>
              Editing ADHEAR Record{" "}
              <Badge variant="secondary" className="ml-2">#{editingRecord.id}</Badge>
            </>
          ) : (
            "New ADHEAR Patient Record"
          )}
        </CardTitle>
        {editingRecord && (
          <Button variant="ghost" size="sm" onClick={onCancelEdit}>Cancel Edit</Button>
        )}
      </CardHeader>
      <CardContent className="pt-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

            {/* Patient Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium border-b pb-2">Patient Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <FormField control={form.control} name="patientName" render={({ field }) => (
                  <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="hospitalName" render={({ field }) => (
                  <FormItem><FormLabel>Hospital / Clinic Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="dob" render={({ field }) => (
                  <FormItem><FormLabel>Date of Birth</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="phone" render={({ field }) => (
                  <FormItem><FormLabel>Contact Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="serial" render={({ field }) => (
                  <FormItem><FormLabel>Device Serial Number</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
            </div>

            {/* Device Issue Description */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium border-b pb-2">Device Issue Description</h3>
              <FormField control={form.control} name="issueDescription" render={({ field }) => (
                <FormItem>
                  <FormLabel>Please describe the problem user is experiencing with the ADHEAR device</FormLabel>
                  <FormControl><Textarea className="h-24" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {/* User Feedback */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium border-b pb-2">User Feedback</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField control={form.control} name="problemFirstOccurred" render={({ field }) => (
                  <FormItem><FormLabel>When did the problem first occur?</FormLabel><FormControl><Input placeholder="e.g. 2 weeks ago" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="occurrenceFrequency" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Constant or Intermittent?</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select frequency" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Constant">Constant</SelectItem>
                        <SelectItem value="Intermittent">Intermittent</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="specificConditions" render={({ field }) => (
                  <FormItem><FormLabel>Any specific conditions when problem occurs?</FormLabel><FormControl><Input placeholder="e.g. outdoors, during calls" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
            </div>

            {/* Troubleshooting Checklist */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium border-b pb-2">Troubleshooting Checklist</h3>
              <p className="text-sm text-muted-foreground">Check all that apply to your situation</p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
                <CheckboxGroup control={form.control} name="audio" label="Audio Quality Issues" options={ADHEAR_AUDIO_OPTIONS} />
                <CheckboxGroup control={form.control} name="physical" label="Physical Device Issues" options={ADHEAR_PHYSICAL_OPTIONS} />
                <CheckboxGroup control={form.control} name="connectivity" label="Connectivity Issues" options={ADHEAR_CONNECTIVITY_OPTIONS} />
                <CheckboxGroup control={form.control} name="accessory" label="Other Issues" options={ADHEAR_OTHER_OPTIONS} />
              </div>
            </div>

            {/* Troubleshooting Steps */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium border-b pb-2">Troubleshooting Steps Attempted</h3>
              <p className="text-sm text-muted-foreground">What steps have you already tried to resolve the issue?</p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
                <CheckboxGroup control={form.control} name="skin" label="Adhesive Adapter" options={ADHEAR_STEPS_ADAPTER} />
                <CheckboxGroup control={form.control} name="steps" label="ADHEAR Audio Processor" options={ADHEAR_STEPS_PROCESSOR} />
              </div>
            </div>

            {/* Resolution & Contact */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium border-b pb-2">Resolution & Contact</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <FormField control={form.control} name="resolved" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Was the issue resolved?</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Yes">Yes</SelectItem>
                        <SelectItem value="No">No</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="contactName" render={({ field }) => (
                  <FormItem><FormLabel>Contact Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="contactEmail" render={({ field }) => (
                  <FormItem><FormLabel>Contact Email Address</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <AdhearResolvedHowCheckboxes control={form.control} />
                <FormField control={form.control} name="nextAction" render={({ field }) => (
                  <FormItem>
                    <FormLabel>If NO — next course of action</FormLabel>
                    <FormControl><Textarea className="h-24" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t">
              <Button type="submit" disabled={isPending} className="px-8">
                {isPending ? "Saving..." : "Save ADHEAR Record"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}