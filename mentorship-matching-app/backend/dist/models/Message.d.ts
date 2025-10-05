import mongoose, { Document } from 'mongoose';
export interface IMessage extends Document {
    _id: mongoose.Types.ObjectId;
    mentorship: mongoose.Types.ObjectId;
    sender: mongoose.Types.ObjectId;
    receiver: mongoose.Types.ObjectId;
    content: string;
    type: 'text' | 'image' | 'file' | 'code' | 'link' | 'system';
    isRead: boolean;
    readAt?: Date;
    isEdited: boolean;
    editedAt?: Date;
    attachments?: {
        url: string;
        filename: string;
        size: number;
        mimeType: string;
    }[];
    codeMetadata?: {
        language: string;
        filename?: string;
    };
    linkMetadata?: {
        title: string;
        description?: string;
        image?: string;
        url: string;
    };
    replyTo?: mongoose.Types.ObjectId;
    systemData?: {
        action: string;
        metadata: any;
    };
    createdAt: Date;
    updatedAt: Date;
    markAsRead(): Promise<void>;
    canEdit(userId: string): boolean;
}
export declare const Message: mongoose.Model<IMessage, {}, {}, {}, mongoose.Document<unknown, {}, IMessage, {}, {}> & IMessage & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
export default Message;
//# sourceMappingURL=Message.d.ts.map