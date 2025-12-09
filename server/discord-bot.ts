import { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";
import { storage } from "./storage";

const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN!;
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID!;

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const commands = [
  new SlashCommandBuilder()
    .setName("ポーカー残高確認")
    .setDescription("指定したユーザーのポーカー残高を確認します")
    .addUserOption(option =>
      option.setName("ユーザー")
        .setDescription("残高を確認するユーザー")
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ポーカー残高一覧")
    .setDescription("全ユーザーのポーカー残高一覧を表示します")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ポーカー残高付与")
    .setDescription("指定したユーザーに残高を付与します")
    .addUserOption(option =>
      option.setName("ユーザー")
        .setDescription("残高を付与するユーザー")
        .setRequired(true))
    .addIntegerOption(option =>
      option.setName("金額")
        .setDescription("付与する金額")
        .setRequired(true)
        .setMinValue(1)),

  new SlashCommandBuilder()
    .setName("ポーカー残高減額")
    .setDescription("指定したユーザーの残高を減額します")
    .addUserOption(option =>
      option.setName("ユーザー")
        .setDescription("残高を減額するユーザー")
        .setRequired(true))
    .addIntegerOption(option =>
      option.setName("金額")
        .setDescription("減額する金額")
        .setRequired(true)
        .setMinValue(1)),

  new SlashCommandBuilder()
    .setName("ポーカーban")
    .setDescription("指定したユーザーをポーカーからBANします")
    .addUserOption(option =>
      option.setName("ユーザー")
        .setDescription("BANするユーザー")
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ポーカーunban")
    .setDescription("指定したユーザーのBANを解除します")
    .addUserOption(option =>
      option.setName("ユーザー")
        .setDescription("BAN解除するユーザー")
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ポーカー付与減額許可ロール")
    .setDescription("残高付与・減額を許可するロールを設定します")
    .addRoleOption(option =>
      option.setName("ロール")
        .setDescription("許可するロール")
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ポーカー許可ロール削除")
    .setDescription("残高付与・減額の許可ロールを削除します")
    .addRoleOption(option =>
      option.setName("ロール")
        .setDescription("削除するロール")
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("ポーカー残高送金")
    .setDescription("他のユーザーに残高を送金します")
    .addUserOption(option =>
      option.setName("ユーザー")
        .setDescription("送金先のユーザー")
        .setRequired(true))
    .addIntegerOption(option =>
      option.setName("金額")
        .setDescription("送金する金額")
        .setRequired(true)
        .setMinValue(1)),
];

async function hasPermission(interaction: ChatInputCommandInteraction): Promise<boolean> {
  const member = interaction.member;
  if (!member) return false;
  
  if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return true;
  }
  
  const memberRoles = member.roles;
  if (!memberRoles || !("cache" in memberRoles)) return false;
  
  for (const [roleId] of memberRoles.cache) {
    if (await storage.isRoleAllowed(roleId)) {
      return true;
    }
  }
  
  return false;
}

client.on("ready", () => {
  console.log(`Discord bot logged in as ${client.user?.tag}`);
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;

  try {
    if (commandName === "ポーカー残高確認") {
      const targetUser = interaction.options.getUser("ユーザー", true);
      const user = await storage.getUserByDiscordId(targetUser.id);
      
      if (!user) {
        await interaction.reply({ content: "このユーザーはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle("残高確認")
        .setDescription(`<@${targetUser.id}> の残高: **${user.balance.toLocaleString()}** チップ`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    else if (commandName === "ポーカー残高一覧") {
      const users = await storage.getAllUsers();
      
      if (users.length === 0) {
        await interaction.reply({ content: "登録ユーザーがいません。", ephemeral: true });
        return;
      }
      
      const sortedUsers = users.sort((a, b) => b.balance - a.balance);
      const lines = sortedUsers.map((u, i) => 
        `${i + 1}. <@${u.discordId}> - **${u.balance.toLocaleString()}** チップ ${u.isBanned ? "(BAN)" : ""}`
      );
      
      const embed = new EmbedBuilder()
        .setColor(0x0099ff)
        .setTitle("ポーカー残高一覧")
        .setDescription(lines.join("\n"))
        .setFooter({ text: `合計 ${users.length} ユーザー` })
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    else if (commandName === "ポーカー残高付与") {
      if (!await hasPermission(interaction)) {
        await interaction.reply({ content: "このコマンドを使用する権限がありません。", ephemeral: true });
        return;
      }
      
      const targetUser = interaction.options.getUser("ユーザー", true);
      const amount = interaction.options.getInteger("金額", true);
      
      const user = await storage.getUserByDiscordId(targetUser.id);
      if (!user) {
        await interaction.reply({ content: "このユーザーはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      await storage.updateUser(user.id, { balance: user.balance + amount });
      
      const admin = await storage.getUserByDiscordId(interaction.user.id);
      await storage.createTransaction({
        type: "admin_grant",
        amount,
        receiverId: user.id,
        adminId: admin?.id,
        description: `管理者による付与 (by ${interaction.user.username})`,
      });
      
      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle("残高付与完了")
        .setDescription(`<@${targetUser.id}> に **${amount.toLocaleString()}** チップを付与しました。\n新しい残高: **${(user.balance + amount).toLocaleString()}** チップ`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === "ポーカー残高減額") {
      if (!await hasPermission(interaction)) {
        await interaction.reply({ content: "このコマンドを使用する権限がありません。", ephemeral: true });
        return;
      }
      
      const targetUser = interaction.options.getUser("ユーザー", true);
      const amount = interaction.options.getInteger("金額", true);
      
      const user = await storage.getUserByDiscordId(targetUser.id);
      if (!user) {
        await interaction.reply({ content: "このユーザーはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      const newBalance = Math.max(0, user.balance - amount);
      await storage.updateUser(user.id, { balance: newBalance });
      
      const admin = await storage.getUserByDiscordId(interaction.user.id);
      await storage.createTransaction({
        type: "admin_deduct",
        amount,
        senderId: user.id,
        adminId: admin?.id,
        description: `管理者による減額 (by ${interaction.user.username})`,
      });
      
      const embed = new EmbedBuilder()
        .setColor(0xff9900)
        .setTitle("残高減額完了")
        .setDescription(`<@${targetUser.id}> から **${amount.toLocaleString()}** チップを減額しました。\n新しい残高: **${newBalance.toLocaleString()}** チップ`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === "ポーカーban") {
      const targetUser = interaction.options.getUser("ユーザー", true);
      
      const user = await storage.getUserByDiscordId(targetUser.id);
      if (!user) {
        await interaction.reply({ content: "このユーザーはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      await storage.updateUser(user.id, { isBanned: true });
      
      const embed = new EmbedBuilder()
        .setColor(0xff0000)
        .setTitle("BAN完了")
        .setDescription(`<@${targetUser.id}> をポーカーからBANしました。`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === "ポーカーunban") {
      const targetUser = interaction.options.getUser("ユーザー", true);
      
      const user = await storage.getUserByDiscordId(targetUser.id);
      if (!user) {
        await interaction.reply({ content: "このユーザーはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      await storage.updateUser(user.id, { isBanned: false });
      
      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle("BAN解除完了")
        .setDescription(`<@${targetUser.id}> のBANを解除しました。`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === "ポーカー付与減額許可ロール") {
      const role = interaction.options.getRole("ロール", true);
      
      await storage.addAllowedRole({
        roleId: role.id,
        roleName: role.name,
        guildId: interaction.guildId!,
      });
      
      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle("許可ロール設定完了")
        .setDescription(`<@&${role.id}> に残高付与・減額の権限を付与しました。`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === "ポーカー許可ロール削除") {
      const role = interaction.options.getRole("ロール", true);
      
      await storage.removeAllowedRole(role.id);
      
      const embed = new EmbedBuilder()
        .setColor(0xff9900)
        .setTitle("許可ロール削除完了")
        .setDescription(`<@&${role.id}> の残高付与・減額の権限を削除しました。`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === "ポーカー残高送金") {
      const targetUser = interaction.options.getUser("ユーザー", true);
      const amount = interaction.options.getInteger("金額", true);
      
      if (targetUser.id === interaction.user.id) {
        await interaction.reply({ content: "自分自身には送金できません。", ephemeral: true });
        return;
      }
      
      const sender = await storage.getUserByDiscordId(interaction.user.id);
      if (!sender) {
        await interaction.reply({ content: "あなたはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      const receiver = await storage.getUserByDiscordId(targetUser.id);
      if (!receiver) {
        await interaction.reply({ content: "送金先のユーザーはポーカーにログインしていません。", ephemeral: true });
        return;
      }
      
      if (sender.balance < amount) {
        await interaction.reply({ content: `残高が不足しています。現在の残高: ${sender.balance.toLocaleString()} チップ`, ephemeral: true });
        return;
      }
      
      await storage.updateUser(sender.id, { balance: sender.balance - amount });
      await storage.updateUser(receiver.id, { balance: receiver.balance + amount });
      
      await storage.createTransaction({
        type: "send",
        amount,
        senderId: sender.id,
        receiverId: receiver.id,
        description: `${sender.username} から ${receiver.username} への送金`,
      });
      
      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle("送金完了")
        .setDescription(`<@${targetUser.id}> に **${amount.toLocaleString()}** チップを送金しました。\nあなたの残高: **${(sender.balance - amount).toLocaleString()}** チップ`)
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }

  } catch (error) {
    console.error("Command error:", error);
    if (!interaction.replied) {
      await interaction.reply({ content: "エラーが発生しました。", ephemeral: true });
    }
  }
});

export async function startDiscordBot() {
  if (!DISCORD_BOT_TOKEN || !DISCORD_CLIENT_ID) {
    console.log("Discord bot credentials not found, skipping bot initialization");
    return;
  }

  try {
    const rest = new REST({ version: "10" }).setToken(DISCORD_BOT_TOKEN);
    
    console.log("Registering Discord slash commands...");
    await rest.put(
      Routes.applicationCommands(DISCORD_CLIENT_ID),
      { body: commands.map(c => c.toJSON()) }
    );
    console.log("Discord slash commands registered successfully");

    await client.login(DISCORD_BOT_TOKEN);
  } catch (error) {
    console.error("Failed to start Discord bot:", error);
  }
}
