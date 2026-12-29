<script setup lang="ts">
import type { AuthUser } from "~/types/auth";
import QrcodeVue from "qrcode.vue";
import { useAuthValidation } from "~/composables/useAuthValidation";
import { usePasskeyRegister } from "@laravel/passkeys/vue";
import { Passkeys } from "@laravel/passkeys";
import { useRoute, useRouter } from "#imports";

definePageMeta({
  layout: "default",
  middleware: ["sanctum:auth", "verified"],
});

const timeLeft = ref(0);
let countdownInterval: ReturnType<typeof setInterval> | null = null;
const TOTAL_SECONDS = 15 * 60;

const { user, refreshIdentity } = useSanctumAuth<AuthUser>();
const config = useRuntimeConfig();

const client = useSanctumClient();
const route = useRoute();
const router = useRouter();

const enrollCourseSlug = computed(
  () => route.query.enroll as string | undefined,
);

const banners = useBanners();
const validation = useAuthValidation();

const notifyEmail = ref(false);
const notifyPush = ref(false);
const pushPermission = ref<NotificationPermission>("default");

Passkeys.configure({
  fetch: {
    credentials: "include",
  },
});

const isSaving = ref(false);
const isUploading = ref(false);
const avatarFile = ref<File | null>(null);
const consentGiven = ref(false);
const is2FAInfoOpen = ref(false);
const pendingAction = ref<"passkey" | "2fa" | null>(null);

const { register: registerPasskey, isLoading: isRegisteringPasskey } =
  usePasskeyRegister();

const addPasskey = () => {
  requestPasswordConfirmation("passkey");
};

const executeAddPasskey = async () => {
  try {
    const deviceName = `Устройство ${new Date().toLocaleDateString()}`;
    await Passkeys.register({
      name: deviceName,
      routes: {
        options: `${config.public.apiBase}/user/passkeys/options`,
        submit: `${config.public.apiBase}/user/passkeys`,
      },
    });
    banners.success("Ключ доступа успешно добавлен! 2FA отключена.");
    await refreshIdentity();
  } catch (e: any) {
    console.error(e);
    banners.error(e.message || "Не удалось добавить ключ доступа.");
  }
};

const form = reactive({
  last_name: "",
  middle_name: "",
  phone: "",
  city: "",
  church_name: "",
  birth_date: "",
  about: "",
  marital_status: "",
  gender: "",
});

const hadConsent = ref(false);

const is2FAEnabled = ref(false);
const is2FAConfirmed = ref(false);
const qrCodeSvg = ref("");
const qrCodeUrl = ref("");
const recoveryCodes = ref<string[]>([]);
const confirmCode = ref("");
const isConfirming2FA = ref(false);
const isDisabling2FA = ref(false);
const isLoading2FA = ref(false);

watchEffect(() => {
  const u = user.value as any;
  is2FAEnabled.value = !!u?.two_factor_enabled;
  is2FAConfirmed.value = !!u?.two_factor_confirmed;
});

onMounted(async () => {
  await refreshIdentity();
  if (user.value) {
    form.last_name = user.value.last_name ?? "";
    form.middle_name = user.value.middle_name ?? "";
    form.phone = user.value.phone ?? "";
    form.city = user.value.city ?? "";
    form.church_name = user.value.church_name ?? "";
    form.birth_date = user.value.birth_date ?? "";
    form.about = user.value.about ?? "";
    form.marital_status = user.value.marital_status ?? "";
    form.gender = user.value.gender ?? "";
    consentGiven.value = user.value.consent_pd ?? false;
    hadConsent.value = user.value.consent_pd ?? false;
    notifyEmail.value = user.value.notify_events_email ?? false;
    notifyPush.value = user.value.notify_events_push ?? false;
  }
  if (import.meta.client && "Notification" in window) {
    pushPermission.value = Notification.permission;
  }
});

const requestPushPermission = async () => {
  if (!("Notification" in window)) return;
  const permission = await Notification.requestPermission();
  pushPermission.value = permission;

  if (permission === "granted") {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        config.public.vapidPublicKey as string,
      ),
    });

    await client("/api/user/notification-settings", {
      method: "PUT",
      body: {
        notify_events_push: true,
        push_subscription: subscription.toJSON(),
      },
    });
    banners.success("Push-уведомления включены!");
  } else {
    banners.warning("Вы отклонили разрешение на пуши.");
    notifyPush.value = false;
  }
};

function urlBase64ToUint8Array(base64String: string | undefined) {
  if (!base64String) {
    console.error("VAPID public key is missing");
    return new Uint8Array(0);
  }

  const cleaned = base64String.replace(/[\s"']/g, "");
  const padding = "=".repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding).replace(/\-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const onFileChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files[0]) {
    avatarFile.value = target.files[0];
  }
};

const uploadAvatar = async () => {
  if (!avatarFile.value) return;
  isUploading.value = true;
  const formData = new FormData();
  formData.append("avatar", avatarFile.value);

  try {
    await client("/api/user/avatar", {
      method: "POST",
      body: formData,
    });
    await refreshIdentity();
    banners.success("Аватар успешно обновлён!");
    avatarFile.value = null;
  } catch (error: any) {
    banners.error(
      error.response?._data?.message || "Не удалось загрузить аватар.",
    );
  } finally {
    isUploading.value = false;
  }
};

const saveAll = async () => {
  if (!consentGiven.value && !hadConsent.value) {
    banners.error("Необходимо согласие на обработку персональных данных.");
    return;
  }

  isSaving.value = true;
  try {
    // Если выбран новый аватар и ещё не загружен — загружаем до проверки
    if (avatarFile.value) {
      await uploadAvatar();
      if (!user.value?.avatar_path && !user.value?.avatar_url) {
        banners.error("Не удалось загрузить фото. Попробуйте ещё раз.");
        return;
      }
    }
    await client("/api/user/extended-profile", {
      method: "PUT",
      body: {
        ...form,
        consent_pd: consentGiven.value,
      },
    });

    if (consentGiven.value) {
      await client("/api/user/notification-settings", {
        method: "PUT",
        body: {
          notify_events_email: notifyEmail.value,
          notify_events_push: notifyPush.value,
        },
      });
    }

    await refreshIdentity();

    if (user.value) {
      hadConsent.value = user.value.consent_pd ?? false;

      if (!user.value.consent_pd) {
        form.last_name = "";
        form.middle_name = "";
        form.phone = "";
        form.city = "";
        form.church_name = "";
        form.birth_date = "";
        form.about = "";
        form.marital_status = "";
        form.gender = "";
        notifyEmail.value = false;
        notifyPush.value = false;
        is2FAEnabled.value = false;
        is2FAConfirmed.value = false;
        clearTwoFactorTimer();
        banners.success("Согласие отозвано. Данные профиля удалены.");
        return;
      }
    }

    // Если пришли с курса — отправляем заявку
    if (enrollCourseSlug.value && consentGiven.value) {
      const u = user.value;
      const isComplete = Boolean(
        u &&
        u.last_name &&
        u.phone &&
        (u.avatar_path || u.avatar_url) &&
        u.city &&
        u.church_name &&
        u.birth_date &&
        u.gender &&
        u.marital_status,
      );

      if (!isComplete) {
        banners.error(
          "Заполните все обязательные поля анкеты, чтобы подать заявку.",
        );
        return;
      }

      try {
        await client(`/api/courses/${enrollCourseSlug.value}/enroll`, {
          method: "POST",
        });
        banners.success("Заявка отправлена преподавателю!");
        await router.push(`/courses/${enrollCourseSlug.value}`);
        return;
      } catch (e: any) {
        banners.error(e?.data?.message ?? "Не удалось отправить заявку.");
      }
    }

    banners.success("Все данные успешно сохранены!");
  } catch (error: any) {
    const serverErrors = error.response?._data?.errors;
    if (serverErrors) {
      const firstError = Object.values(serverErrors)[0];
      banners.error(
        Array.isArray(firstError) ? firstError[0] : "Ошибка валидации",
      );
    } else {
      banners.error("Не удалось сохранить данные.");
    }
  } finally {
    isSaving.value = false;
  }
};

const enable2FA = async () => {
  isLoading2FA.value = true;
  try {
    await client("/user/two-factor-authentication", {
      method: "POST",
      headers: { Accept: "application/json" },
    });

    const qr = (await client("/user/two-factor-qr-code", {
      headers: { Accept: "application/json" },
    })) as { svg: string; url?: string };

    qrCodeUrl.value = qr.url || "";
    is2FAEnabled.value = true;
    await refreshIdentity();
    startTwoFactorTimer();
    banners.success("Сканируйте QR-код в приложении и подтвердите код.");
  } catch (err: any) {
    if (err.response?.status === 423) {
      requestPasswordConfirmation("2fa");
    } else {
      banners.error(err.response?._data?.message ?? "Не удалось включить 2FA.");
    }
  } finally {
    isLoading2FA.value = false;
  }
};

const confirm2FA = async () => {
  if (!confirmCode.value.trim()) {
    banners.error("Введите код из приложения.");
    return;
  }
  isConfirming2FA.value = true;
  try {
    await client("/user/confirmed-two-factor-authentication", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: { code: confirmCode.value },
    });
    await refreshIdentity();
    is2FAConfirmed.value = true;
    confirmCode.value = "";

    const codes = (await client("/user/two-factor-recovery-codes", {
      headers: { Accept: "application/json" },
    })) as string[];
    recoveryCodes.value = codes;
    clearTwoFactorTimer();
    banners.success("2FA успешно включена. Сохраните коды восстановления!");
  } catch (err: any) {
    banners.error(
      err.response?._data?.message ?? "Неверный код. Попробуйте снова.",
    );
  } finally {
    isConfirming2FA.value = false;
  }
};

const disable2FA = async () => {
  isDisabling2FA.value = true;
  try {
    await client("/sanctum/csrf-cookie", { method: "GET" });
    await client("/user/two-factor-authentication", {
      method: "DELETE",
      headers: { Accept: "application/json" },
    });
    await refreshIdentity();
    is2FAEnabled.value = false;
    is2FAConfirmed.value = false;
    qrCodeSvg.value = "";
    qrCodeUrl.value = "";
    recoveryCodes.value = [];
    clearTwoFactorTimer();
    banners.success("2FA отключена.");
  } catch (err: any) {
    banners.error(err.response?._data?.message ?? "Не удалось отключить 2FA.");
  } finally {
    isDisabling2FA.value = false;
  }
};

const formattedTimeLeft = computed(() => {
  const m = Math.floor(timeLeft.value / 60);
  const s = timeLeft.value % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
});

const startTwoFactorTimer = () => {
  clearTwoFactorTimer();
  timeLeft.value = TOTAL_SECONDS;
  countdownInterval = setInterval(() => {
    if (timeLeft.value > 0) {
      timeLeft.value--;
    } else {
      clearTwoFactorTimer();
      banners.warning("Время на настройку 2FA истекло. Попробуйте снова.");
      disable2FA();
    }
  }, 1000);
};

const clearTwoFactorTimer = () => {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  timeLeft.value = 0;
};

const regenerateRecoveryCodes = async () => {
  try {
    const codes = (await client("/user/two-factor-recovery-codes", {
      method: "POST",
      headers: { Accept: "application/json" },
    })) as string[];
    recoveryCodes.value = codes;
    banners.success("Коды восстановления обновлены.");
  } catch (err: any) {
    banners.error(err.response?._data?.message ?? "Не удалось обновить коды.");
  }
};

onBeforeUnmount(async () => {
  clearTwoFactorTimer();
  if (is2FAEnabled.value && !is2FAConfirmed.value) {
    try {
      await client("/user/two-factor-authentication", {
        method: "DELETE",
        headers: { Accept: "application/json" },
      });
    } catch (e) {}
  }
});

const isPasswordModalOpen = ref(false);
const isChangingPassword = ref(false);
const showPasswords = ref(false);
const passwordForm = reactive({
  current_password: "",
  password: "",
  password_confirmation: "",
});
const passwordErrors = ref<Record<string, string[]>>({});
const passwordErrorMessages: Record<string, string> = {
  current_password: "Неверный текущий пароль.",
  password:
    "Пароль не соответствует требованиям безопасности (минимум 8 символов).",
  password_confirmation: "Пароли не совпадают.",
};

const openPasswordModal = () => {
  passwordForm.current_password = "";
  passwordForm.password = "";
  passwordForm.password_confirmation = "";
  passwordErrors.value = {};
  isPasswordModalOpen.value = true;
};

const isConfirmPassModalOpen = ref(false);
const confirmPasswordInput = ref("");
const isConfirmingPass = ref(false);

const requestPasswordConfirmation = (action: "passkey" | "2fa") => {
  pendingAction.value = action;
  confirmPasswordInput.value = "";
  isConfirmPassModalOpen.value = true;
};

const submitPasswordConfirmation = async () => {
  if (!confirmPasswordInput.value) return;
  isConfirmingPass.value = true;
  try {
    await client("/user/confirm-password", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: { password: confirmPasswordInput.value },
    });
    isConfirmPassModalOpen.value = false;
    if (pendingAction.value === "passkey") {
      await executeAddPasskey();
    } else if (pendingAction.value === "2fa") {
      await enable2FA();
    }
  } catch (err: any) {
    banners.error("Неверный пароль. Попробуйте снова.");
  } finally {
    isConfirmingPass.value = false;
    pendingAction.value = null;
  }
};

const updatePassword = async () => {
  passwordErrors.value = {};
  const clientErrors = validation.validatePassword(passwordForm.password);
  const confirmErrors = validation.validatePasswordConfirmation(
    passwordForm.password,
    passwordForm.password_confirmation,
  );

  if (clientErrors) {
    banners.error(clientErrors, { title: "Новый пароль" });
    return;
  }
  if (confirmErrors) {
    banners.error(confirmErrors, { title: "Подтверждение" });
    return;
  }

  isChangingPassword.value = true;
  try {
    await client("/user/password", {
      method: "PUT",
      headers: { Accept: "application/json" },
      body: {
        current_password: passwordForm.current_password,
        password: passwordForm.password,
        password_confirmation: passwordForm.password_confirmation,
      },
    });
    banners.success("Пароль успешно изменен!");
    isPasswordModalOpen.value = false;
  } catch (err: any) {
    const errors = err.response?._data?.errors;
    if (errors) {
      passwordErrors.value = errors;
      for (const [field, messages] of Object.entries(errors)) {
        const fieldLabel =
          field === "current_password"
            ? "Текущий пароль"
            : field === "password"
              ? "Новый пароль"
              : "Ошибка";
        const message =
          passwordErrorMessages[field] ||
          (messages as string[])[0] ||
          "Ошибка валидации пароля";
        banners.error(message, { title: fieldLabel });
      }
    } else {
      banners.error(
        err.response?._data?.message ?? "Не удалось изменить пароль.",
      );
    }
  } finally {
    isChangingPassword.value = false;
  }
};
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
    <h1 class="text-3xl font-bold text-white mb-8">Мой профиль</h1>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <!-- Левая колонка: Аватар и безопасность -->
      <div class="md:col-span-1 space-y-6">
        <div
          class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 flex flex-col items-center"
        >
          <div class="relative group mb-4">
            <img
              v-if="user?.avatar_url"
              :src="user.avatar_url"
              alt="Аватар"
              class="w-32 h-32 rounded-full object-cover border-4 border-white/10 shadow-lg"
            />
            <div
              v-else
              class="w-32 h-32 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-4xl shadow-lg"
            >
              {{ (user?.name ?? "Г").charAt(0).toUpperCase() }}
            </div>
          </div>

          <h2 class="text-xl font-semibold text-white text-center">
            {{ user?.name }}
          </h2>
          <p class="text-sm text-gray-400 mb-4">{{ user?.email }}</p>

          <div
            v-if="user?.roles?.length"
            class="flex flex-wrap justify-center gap-2 mt-3 mb-4"
          >
            <span
              v-for="role in user.roles"
              :key="role.value"
              class="inline-block px-3 py-1 text-xs font-medium rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30"
              :title="role.value"
            >
              {{ role.label }}
            </span>
          </div>

          <template v-if="user?.can_upload_avatar">
            <label
              class="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 transition"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              {{ avatarFile ? "Файл выбран" : "Изменить фото" }}
              <input
                type="file"
                class="hidden"
                accept="image/*"
                @change="onFileChange"
              />
            </label>

            <button
              v-if="avatarFile"
              @click="uploadAvatar"
              :disabled="isUploading"
              class="mt-2 text-sm text-blue-300 hover:text-blue-200 transition"
            >
              {{ isUploading ? "Загрузка..." : "Сохранить фото" }}
            </button>
          </template>
        </div>

        <!-- Блок безопасности -->
        <div
          class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 space-y-6"
        >
          <h3 class="text-lg font-semibold text-white">Безопасность</h3>

          <div>
            <p class="text-sm text-gray-400 mb-3">
              Сменить пароль от аккаунта.
            </p>
            <button
              type="button"
              @click="openPasswordModal"
              class="w-full py-2 px-4 rounded-lg text-sm font-semibold text-gray-200 border border-white/20 hover:text-white hover:bg-white/10 transition"
            >
              Сменить пароль
            </button>
          </div>

          <div class="border-t border-white/10"></div>

          <div class="border-t border-white/10 pt-6 mt-6">
            <p class="text-sm font-medium text-white mb-3">
              Ключи доступа (Passkeys)
            </p>
            <div
              v-if="user?.has_passkeys"
              class="text-sm text-emerald-300 mb-3"
            >
              ✅ У вас добавлен ключ доступа.
            </div>
            <div v-else class="text-sm text-gray-400 mb-3">
              Входите без пароля с помощью отпечатка пальца или Face ID.
            </div>
            <button
              v-if="!user?.has_passkeys"
              @click="addPasskey"
              :disabled="isRegisteringPasskey"
              class="w-full py-2 px-4 rounded-lg text-sm font-semibold text-gray-200 border border-white/20 hover:bg-white/10 transition"
            >
              {{
                isRegisteringPasskey ? "Добавление..." : "Добавить ключ доступа"
              }}
            </button>
          </div>

          <div class="border-t border-white/10"></div>

          <!-- 2FA -->
          <div>
            <p class="text-sm font-medium text-white mb-3">
              Двухфакторная аутентификация
            </p>
            <template v-if="!is2FAEnabled">
              <div
                class="mt-4 p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm text-blue-100 cursor-pointer select-none hover:bg-blue-500/20 transition"
                @click="is2FAInfoOpen = !is2FAInfoOpen"
              >
                <div class="flex items-center justify-between">
                  <h3
                    class="font-bold text-base text-white flex items-center gap-2"
                  >
                    🔐 Как работает 2FA?
                  </h3>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="w-5 h-5 transition-transform duration-200"
                    :class="{ 'rotate-180': is2FAInfoOpen }"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    stroke-width="2"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </div>
              </div>
              <div
                v-if="is2FAInfoOpen"
                class="mt-2 p-5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm text-blue-100"
              >
                <p class="mb-3 opacity-90">
                  Это дополнительный уровень защиты.
                </p>
                <ol class="list-decimal list-inside space-y-3 opacity-90">
                  <li>
                    <strong>Установите приложение-аутентификатор.</strong>
                  </li>
                  <li><strong>Включите 2FA.</strong></li>
                  <li><strong>Сохраните коды восстановления!</strong></li>
                </ol>
                <div class="mt-4 flex justify-end">
                  <button
                    type="button"
                    @click="is2FAInfoOpen = false"
                    class="text-xs font-semibold text-blue-300 hover:text-white transition"
                  >
                    Свернуть инструкцию ↑
                  </button>
                </div>
              </div>
              <button
                type="button"
                @click="enable2FA"
                :disabled="isLoading2FA"
                class="w-full py-2 px-4 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition mt-4"
              >
                {{ isLoading2FA ? "Включение..." : "Включить 2FA" }}
              </button>
            </template>
            <template v-else-if="!is2FAConfirmed">
              <p class="text-sm text-gray-300 mb-3">
                Отсканируйте QR-код и введите 6-значный код.
              </p>
              <p
                v-if="timeLeft > 0"
                class="text-xs text-amber-400 text-center mb-3"
              >
                Осталось:
                <span class="font-mono font-bold">{{ formattedTimeLeft }}</span>
              </p>
              <div
                v-if="qrCodeUrl"
                class="flex justify-center mb-3 p-2 bg-white rounded"
              >
                <QrcodeVue :value="qrCodeUrl" :size="180" level="M" />
              </div>
              <div class="space-y-2">
                <input
                  v-model="confirmCode"
                  type="text"
                  inputmode="numeric"
                  maxlength="6"
                  placeholder="123456"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-center tracking-widest text-lg"
                />
                <button
                  type="button"
                  @click="confirm2FA"
                  :disabled="isConfirming2FA"
                  class="w-full py-2 px-4 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition"
                >
                  {{ isConfirming2FA ? "Проверка..." : "Подтвердить код" }}
                </button>
              </div>
            </template>
            <template v-else>
              <p class="text-sm text-emerald-300 mb-3">
                ✅ Двухфакторная аутентификация включена.
              </p>
              <div v-if="recoveryCodes.length" class="mb-3">
                <p class="text-xs text-gray-400 mb-1">Коды восстановления:</p>
                <div
                  class="grid grid-cols-2 gap-1 text-xs font-mono text-gray-200 bg-black/20 p-2 rounded"
                >
                  <span v-for="code in recoveryCodes" :key="code">{{
                    code
                  }}</span>
                </div>
              </div>
              <div class="flex flex-col gap-2">
                <button
                  type="button"
                  @click="regenerateRecoveryCodes"
                  class="w-full py-2 px-4 rounded-lg text-sm font-semibold text-gray-200 border border-white/20 hover:bg-white/10 transition"
                >
                  Перегенерировать коды
                </button>
                <button
                  type="button"
                  @click="disable2FA"
                  :disabled="isDisabling2FA"
                  class="w-full py-2 px-4 rounded-lg text-sm font-semibold text-red-300 border border-red-500/30 hover:bg-red-500/10 transition disabled:opacity-50"
                >
                  {{ isDisabling2FA ? "Отключение..." : "Отключить 2FA" }}
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- Правая колонка: Форма и уведомления -->
      <div class="md:col-span-2 space-y-6">
        <div
          v-if="enrollCourseSlug"
          class="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg text-sm text-blue-100"
        >
          Чтобы записаться на курс, заполните анкету и дайте согласие на
          обработку персональных данных. После сохранения заявка автоматически
          уйдёт преподавателю на рассмотрение.
        </div>

        <!-- Блок формы -->
        <div
          class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 sm:p-8"
        >
          <h3 class="text-lg font-semibold text-white mb-4">
            Дополнительная информация
          </h3>

          <div
            class="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg"
          >
            <div class="flex items-start gap-3">
              <input
                type="checkbox"
                id="consent"
                v-model="consentGiven"
                class="mt-1 w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <label
                  for="consent"
                  class="text-sm text-gray-200 cursor-pointer block mb-1"
                  >Я даю согласие на обработку персональных данных</label
                >
                <p class="text-xs text-gray-400">
                  Я согласен на обработку следующих данных: Фамилия, Имя,
                  Отчество, Фото, Телефон, Город, Церковь, Дата рождения, О
                  себе, Семейное положение, Пол. Цель: отображение данных на
                  сайте.
                  <NuxtLink to="/privacy" class="text-blue-300 hover:underline"
                    >Политика конфиденциальности</NuxtLink
                  >.
                </p>
              </div>
            </div>
          </div>

          <div
            class="space-y-4"
            :class="{ 'opacity-50 pointer-events-none': !consentGiven }"
          >
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Фамилия</label
                >
                <input
                  v-model="form.last_name"
                  type="text"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Отчество</label
                >
                <input
                  v-model="form.middle_name"
                  type="text"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Телефон</label
                >
                <input
                  v-model="form.phone"
                  type="tel"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Город</label
                >
                <input
                  v-model="form.city"
                  type="text"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Церковь</label
                >
                <input
                  v-model="form.church_name"
                  type="text"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Дата рождения</label
                >
                <input
                  v-model="form.birth_date"
                  type="date"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Пол</label
                >
                <select
                  v-model="form.gender"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                >
                  <option value="">Не указан</option>
                  <option value="male">Мужской</option>
                  <option value="female">Женский</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Семейное положение</label
                >
                <select
                  v-model="form.marital_status"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
                >
                  <option value="">Не указано</option>
                  <option value="single">Не женат / Не замужем</option>
                  <option value="married">Женат / Замужем</option>
                  <option value="divorced">Разведён(а)</option>
                  <option value="widowed">Вдовец / Вдова</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-400 mb-1"
                >О себе</label
              >
              <textarea
                v-model="form.about"
                rows="3"
                class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm"
              ></textarea>
            </div>
          </div>
        </div>

        <!-- Блок уведомлений -->
        <div
          class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 sm:p-8"
        >
          <h3 class="text-lg font-semibold text-white mb-4">Уведомления</h3>
          <div class="space-y-4">
            <label class="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                v-model="notifyEmail"
                class="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span class="text-sm text-gray-200"
                >Получать письма о новых событиях</span
              >
            </label>
            <label class="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                v-model="notifyPush"
                @change="notifyPush ? requestPushPermission() : null"
                class="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span class="text-sm text-gray-200"
                >Получать push-уведомления о новых событиях</span
              >
            </label>
            <p v-if="pushPermission === 'denied'" class="text-xs text-red-400">
              Вы запретили уведомления в браузере. Разрешите их в настройках
              браузера.
            </p>
          </div>
        </div>

        <!-- ЕДИНАЯ КНОПКА СОХРАНЕНИЯ -->
        <div class="flex justify-end">
          <ClientOnly>
            <button
              @click="saveAll"
              :disabled="isSaving || (!consentGiven && !hadConsent)"
              class="px-6 py-2.5 rounded-lg font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition"
            >
              {{ isSaving ? "Сохранение..." : "Сохранить изменения" }}
            </button>
            <template #fallback>
              <div class="h-[42px]"></div>
            </template>
          </ClientOnly>
        </div>
      </div>
    </div>

    <!-- Модалки (без изменений) -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isPasswordModalOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          @click.self="isPasswordModalOpen = false"
        >
          <div
            class="w-full max-w-md rounded-2xl bg-[#1e1b4b] border border-white/10 shadow-2xl p-6"
          >
            <h3 class="text-xl font-bold text-white mb-4">Смена пароля</h3>
            <form
              @submit.prevent="updatePassword"
              class="space-y-4"
              autocomplete="off"
            >
              <div style="display: none" aria-hidden="true">
                <input type="text" name="fakeusernameremembered" />
                <input type="password" name="fakepasswordremembered" />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Текущий пароль</label
                >
                <input
                  v-model="passwordForm.current_password"
                  :type="showPasswords ? 'text' : 'password'"
                  required
                  autocomplete="off"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  :class="{
                    'border-red-500 ring-1 ring-red-500':
                      passwordErrors.current_password,
                  }"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Новый пароль</label
                >
                <input
                  v-model="passwordForm.password"
                  :type="showPasswords ? 'text' : 'password'"
                  required
                  autocomplete="new-password"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  :class="{
                    'border-red-500 ring-1 ring-red-500':
                      passwordErrors.password,
                  }"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-gray-400 mb-1"
                  >Повторите новый пароль</label
                >
                <input
                  v-model="passwordForm.password_confirmation"
                  :type="showPasswords ? 'text' : 'password'"
                  required
                  autocomplete="new-password"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div class="flex items-center gap-2 mt-2">
                <input
                  type="checkbox"
                  id="show-pass"
                  v-model="showPasswords"
                  class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label
                  for="show-pass"
                  class="text-xs text-gray-300 cursor-pointer"
                  >Показать пароли</label
                >
              </div>
              <div
                class="flex justify-end gap-3 mt-6 pt-4 border-t border-white/10"
              >
                <button
                  type="button"
                  @click="isPasswordModalOpen = false"
                  class="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-white/10 transition"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  :disabled="isChangingPassword"
                  class="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition"
                >
                  {{ isChangingPassword ? "Сохранение..." : "Сохранить" }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isConfirmPassModalOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          @click.self="isConfirmPassModalOpen = false"
        >
          <div
            class="w-full max-w-sm rounded-2xl bg-[#1e1b4b] border border-white/10 shadow-2xl p-6"
          >
            <h3 class="text-xl font-bold text-white mb-2">
              Подтверждение пароля
            </h3>
            <p class="text-xs text-gray-300 mb-4">
              В целях безопасности введите текущий пароль, чтобы
              <span v-if="pendingAction === 'passkey'"
                >добавить ключ доступа</span
              >
              <span v-else-if="pendingAction === '2fa'"
                >включить двухфакторную аутентификацию</span
              >.
            </p>
            <form
              @submit.prevent="submitPasswordConfirmation"
              class="space-y-4"
            >
              <div>
                <input
                  v-model="confirmPasswordInput"
                  type="password"
                  placeholder="Текущий пароль"
                  required
                  autocomplete="off"
                  class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div class="flex justify-end gap-3 mt-4">
                <button
                  type="button"
                  @click="isConfirmPassModalOpen = false"
                  class="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-white/10 transition"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  :disabled="isConfirmingPass"
                  class="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition"
                >
                  {{ isConfirmingPass ? "Проверка..." : "Подтвердить" }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
