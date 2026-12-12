
const {
  Client,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder
} = require("discord.js");

const fs = require("node:fs");
const path = require("node:path");

// ===============================
// BARAKAT COMMUNITY SYSTEM
// ===============================

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID || "1561074820786159636";
const GUILD_ID = process.env.GUILD_ID || "1525640813831258183";

if (!TOKEN) {
  console.error("❌ DISCORD_TOKEN غير موجود في Railway Variables");
  process.exit(1);
}

// قاعدة البيانات
const DATA_DIR = process.env.DATA_DIR || "./data";
const DB_FILE = path.join(DATA_DIR, "database.json");

fs.mkdirSync(DATA_DIR, { recursive: true });

function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    }
  } catch (error) {
    console.error("Database read error:", error);
  }
  return { guilds: {} };
}

const database = loadDatabase();

function saveDatabase() {
  const tempFile = DB_FILE + ".tmp";
  fs.writeFileSync(tempFile, JSON.stringify(database, null, 2));
  fs.renameSync(tempFile, DB_FILE);
}

function getConfig(guildId) {
  if (!database.guilds[guildId]) {
    database.guilds[guildId] = {
      welcomeChannel: null,
      autoRole: null,
      logsChannel: null,
      ticketChannel: null,
      applicationChannel: null,
      levelsEnabled: false,
      prayersEnabled: false
    };
    saveDatabase();
  }

  return database.guilds[guildId];
}

// ===============================
// DISCORD CLIENT
// ===============================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.GuildMember
  ]
});

// ===============================
// SLASH COMMANDS
// ===============================

const commands = [

  new SlashCommandBuilder()
    .setName("setup_welcome")
    .setDescription("إعداد نظام الترحيب والرول التلقائي")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("قناة الترحيب")
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName("role")
        .setDescription("الرول التلقائي")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("setup_logs")
    .setDescription("تحديد قناة اللوجات")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("قناة اللوجات")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("say")
    .setDescription("إرسال رسالة باسم البوت")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("القناة المطلوبة")
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName("message")
        .setDescription("نص الرسالة")
        .setRequired(true)
        .setMaxLength(2000)
    ),

  new SlashCommandBuilder()
    .setName("announce")
    .setDescription("نشر إعلان رسمي بتصميم")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("قناة الإعلان")
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName("title")
        .setDescription("عنوان الإعلان")
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName("message")
        .setDescription("محتوى الإعلان")
        .setRequired(true)
        .setMaxLength(4000)
    ),

  new SlashCommandBuilder()
    .setName("system")
    .setDescription("عرض حالة أنظمة البوت")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

].map(command => command.toJSON());

// ===============================
// REGISTER COMMANDS
// ===============================

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands }
  );

  console.log("✅ تم تسجيل أوامر Slash بنجاح");
}

// ===============================
// BOT READY
// ===============================

client.once("ready", () => {
  console.log("================================");
  console.log("👑 BARAKAT COMMUNITY SYSTEM");
  console.log(`🤖 Logged in as ${client.user.tag}`);
  console.log(`🌐 Guild ID: ${GUILD_ID}`);
  console.log("================================");

  client.user.setActivity("BARAKAT COMMUNITY");
});

// ===============================
// WELCOME + AUTO ROLE
// ===============================

client.on("guildMemberAdd", async member => {
  const config = getConfig(member.guild.id);

  // إعطاء الرول التلقائي
  if (config.autoRole) {
    try {
      const role = await member.guild.roles.fetch(config.autoRole);

      if (role && role.editable) {
        await member.roles.add(role);
      }
    } catch (error) {
      console.error("Auto role error:", error);
    }
  }

  // رسالة الترحيب
  if (config.welcomeChannel) {
    try {
      const channel = await member.guild.channels.fetch(
        config.welcomeChannel
      );

      if (channel && channel.isTextBased()) {
        const embed = new EmbedBuilder()
          .setColor("#D4AF37")
          .setTitle("👑 أهلاً وسهلاً بك في BARAKAT COMMUNITY")
          .setDescription(
            `أهلاً ${member}\n\n` +
            "نورت مجتمعنا يا بطل ❤️\n" +
            "معاً نكبر ونصنع مجتمع أفضل.\n\n" +
            `أنت العضو رقم **${member.guild.memberCount}**`
          )
          .setThumbnail(member.user.displayAvatarURL())
          .setFooter({ text: "BARAKAT COMMUNITY" })
          .setTimestamp();

        await channel.send({
          content: `مرحباً ${member}`,
          embeds: [embed]
        });
      }
    } catch (error) {
      console.error("Welcome error:", error);
    }
  }
});

// ===============================
// MEMBER LEAVE LOG
// ===============================

client.on("guildMemberRemove", async member => {
  const config = getConfig(member.guild.id);
  if (!config.logsChannel) return;

  try {
    const channel = await member.guild.channels.fetch(
      config.logsChannel
    );

    if (channel && channel.isTextBased()) {
      const embed = new EmbedBuilder()
        .setColor("#C0392B")
        .setTitle("📤 مغادرة عضو")
        .setDescription(
          `العضو: **${member.user.tag}**\n` +
          `ID: \`${member.id}\``
        )
        .setTimestamp();

      await channel.send({ embeds: [embed] });
    }
  } catch (error) {
    console.error("Leave log error:", error);
  }
});

// ===============================
// MESSAGE DELETE LOG
// ===============================

client.on("messageDelete", async message => {
  if (!message.guild || message.author?.bot) return;

  const config = getConfig(message.guild.id);
  if (!config.logsChannel) return;

  try {
    const channel = await message.guild.channels.fetch(
      config.logsChannel
    );

    if (channel && channel.isTextBased()) {
      const embed = new EmbedBuilder()
        .setColor("#E74C3C")
        .setTitle("🗑️ حذف رسالة")
        .addFields(
          {
            name: "العضو",
            value: message.author?.tag || "غير معروف"
          },
          {
            name: "القناة",
            value: `${message.channel}`
          },
          {
            name: "محتوى الرسالة",
            value: (message.content || "لا يوجد نص").slice(0, 1000)
          }
        )
        .setTimestamp();

      await channel.send({ embeds: [embed] });
    }
  } catch (error) {
    console.error("Message delete log error:", error);
  }
});

// ===============================
// SLASH INTERACTIONS
// ===============================

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.guild) return;

  const config = getConfig(interaction.guild.id);

  try {

    // إعداد الترحيب والرول
    if (interaction.commandName === "setup_welcome") {
      const channel = interaction.options.getChannel("channel");
      const role = interaction.options.getRole("role");

      config.welcomeChannel = channel.id;
      config.autoRole = role.id;

      saveDatabase();

      return interaction.reply({
        content:
          `✅ تم إعداد نظام الترحيب بنجاح.\n` +
          `قناة الترحيب: ${channel}\n` +
          `الرول التلقائي: ${role}`,
        ephemeral: true
      });
    }

    // إعداد اللوجات
    if (interaction.commandName === "setup_logs") {
      const channel = interaction.options.getChannel("channel");

      config.logsChannel = channel.id;
      saveDatabase();

      return interaction.reply({
        content: `✅ تم تحديد قناة اللوجات: ${channel}`,
        ephemeral: true
      });
    }

    // إرسال رسالة
    if (interaction.commandName === "say") {
      const channel = interaction.options.getChannel("channel");
      const message = interaction.options.getString("message");

      if (!channel.isTextBased()) {
        return interaction.reply({
          content: "❌ هذه ليست قناة نصية.",
          ephemeral: true
        });
      }

      await channel.send({ content: message });

      return interaction.reply({
        content: "✅ تم إرسال الرسالة بنجاح.",
        ephemeral: true
      });
    }

    // إعلان رسمي
    if (interaction.commandName === "announce") {
      const channel = interaction.options.getChannel("channel");
      const title = interaction.options.getString("title");
      const message = interaction.options.getString("message");

      if (!channel.isTextBased()) {
        return interaction.reply({
          content: "❌ هذه ليست قناة نصية.",
          ephemeral: true
        });
      }

      const embed = new EmbedBuilder()
        .setColor("#D4AF37")
        .setTitle(`📢 ${title}`)
        .setDescription(message)
        .setFooter({ text: "BARAKAT COMMUNITY" })
        .setTimestamp();

      await channel.send({ embeds: [embed] });

      return interaction.reply({
        content: "✅ تم نشر الإعلان.",
        ephemeral: true
      });
    }

    // حالة الأنظمة
    if (interaction.commandName === "system") {
      const embed = new EmbedBuilder()
        .setColor("#D4AF37")
        .setTitle("👑 BARAKAT SYSTEM STATUS")
        .addFields(
          {
            name: "الترحيب",
            value: config.welcomeChannel ? "🟢 مفعل" : "🔴 غير معد",
            inline: true
          },
          {
            name: "الرول التلقائي",
            value: config.autoRole ? "🟢 مفعل" : "🔴 غير معد",
            inline: true
          },
          {
            name: "اللوجات",
            value: config.logsChannel ? "🟢 مفعل" : "🔴 غير معد",
            inline: true
          },
          {
            name: "التذاكر",
            value: "🟡 المرحلة القادمة",
            inline: true
          },
          {
            name: "التقديم",
            value: "🟡 المرحلة القادمة",
            inline: true
          },
          {
            name: "الليفل",
            value: "🟡 المرحلة القادمة",
            inline: true
          }
        )
        .setFooter({ text: "BARAKAT COMMUNITY SYSTEM" })
        .setTimestamp();

      return interaction.reply({
        embeds: [embed],
        ephemeral: true
      });
    }

  } catch (error) {
    console.error("Command error:", error);

    const response = {
      content: "❌ حدث خطأ أثناء تنفيذ الأمر.",
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

// ===============================
// START BOT
// ===============================

async function startBot() {
  try {
    await registerCommands();
    await client.login(TOKEN);
  } catch (error) {
    console.error("❌ Bot startup error:", error);
    process.exit(1);
  }
}

startBot();
