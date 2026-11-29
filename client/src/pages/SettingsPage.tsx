import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { deleteUserAccount } from "../lib/api";
import {
  Container,
  Group,
  Title,
  ActionIcon,
  Stack,
  Text,
  Paper,
  Divider,
  Modal,
  SegmentedControl,
  useMantineColorScheme,
  Switch,
  Button,
  Loader,
} from "@mantine/core";
import {
  IconArrowLeft,
  IconClock,
  IconDownload,
  IconUpload,
  IconLogout,
  IconTrash,
} from "@tabler/icons-react";
import { TimeInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { downloadHabits, readHabitsFromFile } from "../lib/backup";
import { useHabitsContext } from "../context/HabitsContext";
import {
  subscribeToPush,
  unsubscribeFromPush,
  checkSubscription,
  updateNotificationTime,
  getNotificationTime,
} from "../lib/push";

export function SettingsPage() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const { colorScheme, setColorScheme } = useMantineColorScheme();

  const { habits, importHabits } = useHabitsContext();
  const [email, setEmail] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email || null);
    });
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Состояния для темы и языка ---
  const currentLang = i18n.language.startsWith("ru") ? "ru" : "en";
  const handleLanguageChange = (val: string) => {
    i18n.changeLanguage(val);
    localStorage.setItem("appLanguage", val);
  };

  // --- Состояния для уведомлений ---
  const [notifTime, setNotifTime] = useState(() => {
    return localStorage.getItem("notificationTime") || "20:00";
  });
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSavingTime, setIsSavingTime] = useState(false);
  const [isLoadingNotif, setIsLoadingNotif] = useState(true);

  useEffect(() => {
    checkSubscription()
      .then((subbed) => {
        setIsSubscribed(subbed);
        if (subbed) {
          return getNotificationTime();
        }
      })
      .then((time) => {
        if (time) {
          setNotifTime(time);
          localStorage.setItem("notificationTime", time);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoadingNotif(false));
  }, []);

  const handleToggleNotifications = async () => {
    if (isSubscribed) {
      await unsubscribeFromPush();
      setIsSubscribed(false);
    } else {
      await subscribeToPush();
      setIsSubscribed(true);
    }
  };

  const handleSaveTime = async () => {
    setIsSavingTime(true);
    try {
      await updateNotificationTime(notifTime);
      localStorage.setItem("notificationTime", notifTime);
      notifications.show({
        title: t("success"),
        message: t("timeSaved"),
        color: "green",
      });
    } catch (err) {
      notifications.show({
        title: t("error"),
        message: (err as Error).message,
        color: "red",
      });
    } finally {
      setIsSavingTime(false);
    }
  };
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = await readHabitsFromFile(file);
      await importHabits(imported);
      notifications.show({
        title: t("success"),
        message: t("importSuccess"),
        color: "green",
      });
    } catch (err) {
      notifications.show({
        title: t("error"),
        message: (err as Error).message,
        color: "red",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (isLoadingNotif) {
    return (
      <Container size="sm" py="xl">
        <Group mb="lg" gap="sm">
          <ActionIcon variant="default" size="lg" onClick={() => navigate("/")}>
            <IconArrowLeft size={20} stroke={1.5} />
          </ActionIcon>
          <Title order={2}>{t("settings")}</Title>
        </Group>
        <Loader color="blue" />
      </Container>
    );
  }

  return (
    <Container size="sm" py="xl" pb={100}>
      <Group mb="lg" gap="sm">
        <ActionIcon
          variant="default"
          size="lg"
          aria-label="Back"
          onClick={() => navigate("/")}
        >
          <IconArrowLeft size={20} stroke={1.5} />
        </ActionIcon>
        <Title order={2}>{t("settings")}</Title>
      </Group>

      <Stack gap="lg">
        {/* Блок: Аккаунт */}
        <Paper withBorder p="md" radius="md">
          <Text fw={500} mb="sm">
            {t("account")}
          </Text>
          <Group justify="space-between" wrap="nowrap" align="center">
            <Text
              size="sm"
              fw={500}
              style={{
                textOverflow: "ellipsis",
                overflow: "hidden",
                whiteSpace: "nowrap",
                flex: 1,
              }}
            >
              {email || "..."}
            </Text>
            <Button
              variant="light"
              color="red"
              leftSection={<IconLogout size={16} />}
              onClick={() => supabase.auth.signOut()}
            >
              {t("logout")}
            </Button>
          </Group>
        </Paper>

        {/* Блок 1: Внешний вид (Тема) */}
        <Paper withBorder p="md" radius="md">
          <Text fw={500} mb="sm">
            {t("appearance")}
          </Text>
          <SegmentedControl
            fullWidth
            value={colorScheme}
            onChange={(value) =>
              setColorScheme(value as "light" | "dark" | "auto")
            }
            data={[
              { label: t("themeLight"), value: "light" },
              { label: t("themeDark"), value: "dark" },
              { label: t("themeAuto"), value: "auto" },
            ]}
          />
        </Paper>

        {/* Блок 2: Язык */}
        <Paper withBorder p="md" radius="md">
          <Text fw={500} mb="sm">
            {t("language")}
          </Text>
          <SegmentedControl
            fullWidth
            value={currentLang}
            onChange={handleLanguageChange}
            data={[
              { label: "Русский", value: "ru" },
              { label: "English", value: "en" },
            ]}
          />
        </Paper>

        {/* Блок 3: Уведомления */}
        <Paper withBorder p="md" radius="md">
          <Group justify="space-between" mb={isSubscribed ? "md" : 0}>
            <Text fw={500}>{t("notifications")}</Text>
            <Switch
              checked={isSubscribed}
              onChange={handleToggleNotifications}
              color="blue"
            />
          </Group>

          {isSubscribed && (
            <Stack gap="sm">
              <TimeInput
                label={t("notifTime")}
                value={notifTime}
                onChange={(event) => setNotifTime(event.currentTarget.value)}
                leftSection={<IconClock size={16} />}
              />
              <Button
                variant="light"
                loading={isSavingTime}
                onClick={handleSaveTime}
              >
                {t("saveTime")}
              </Button>
            </Stack>
          )}
        </Paper>
        {/* Блок 4: Данные */}
        <Paper withBorder p="md" radius="md">
          <Text fw={500} mb="sm">
            {t("data")}
          </Text>
          <Group grow>
            <Button
              variant="light"
              leftSection={<IconDownload size={16} />}
              onClick={() => downloadHabits(habits)}
            >
              {t("export")}
            </Button>
            <Button
              variant="light"
              leftSection={<IconUpload size={16} />}
              onClick={() => fileInputRef.current?.click()}
            >
              {t("import")}
            </Button>
          </Group>
          <input
            type="file"
            accept=".json,application/json"
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={handleImport}
          />
        </Paper>
        {/* Блок: Опасная зона */}
        <Paper
          withBorder
          p="md"
          radius="md"
          style={{ borderColor: "var(--mantine-color-red-2)" }}
        >
          <Text fw={500} c="red" mb="sm">
            {t("dangerZone")}
          </Text>
          <Group justify="space-between" align="center">
            <Text size="sm" c="dimmed" style={{ flex: 1, paddingRight: 10 }}>
              {t("dangerZoneDesc")}
            </Text>
            <Button
              variant="outline"
              color="red"
              leftSection={<IconTrash size={16} />}
              onClick={() => setDeleteModalOpen(true)}
            >
              {t("deleteAccount")}
            </Button>
          </Group>
        </Paper>
        <Divider />

        <Text size="xs" c="dimmed" ta="center">
          v0.1.0
        </Text>
      </Stack>
      {/* Модалка подтверждения удаления */}
      <Modal
        opened={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title={t("deleteAccount")}
        size="md"
        centered
      >
        <Text mb="lg">{t("deleteAccountConfirm")}</Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setDeleteModalOpen(false)}>
            {t("cancel")}
          </Button>
          <Button
            color="red"
            loading={isDeleting}
            onClick={async () => {
              setIsDeleting(true);
              try {
                // 1. Удаляем на бэкенде
                await deleteUserAccount();

                // 2. Очищаем локальные данные (время уведомлений, онбординг)
                localStorage.clear();

                // 3. Выходим из аккаунта (сработает AuthScreen)
                await supabase.auth.signOut();

                notifications.show({
                  title: t("success"),
                  message: t("accountDeleted"),
                  color: "green",
                });
              } catch (err) {
                notifications.show({
                  title: t("error"),
                  message: (err as Error).message,
                  color: "red",
                });
                setIsDeleting(false);
              }
            }}
          >
            {t("delete")}
          </Button>
        </Group>
      </Modal>
    </Container>
  );
}
