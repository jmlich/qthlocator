#include "qthlocatorconfig.h"

#include <QCoreApplication>
#include <QDebug>
#include <QDir>
#include <QFile>
#include <QStandardPaths>

#include <functional>


QthLocatorConfig::QthLocatorConfig(QObject *parent)
    : QObject(parent)
{

}

QthLocatorConfig *QthLocatorConfig::instance()
{
    static QthLocatorConfig *inst = nullptr;
    if (!inst) {
        inst = new QthLocatorConfig(qApp);
    }
    return inst;
}

QVariant QthLocatorConfig::value(const QString &key, const QVariant &def) const
{
    QSettings settings;
    return settings.value(key, def);
}

void QthLocatorConfig::setValue(const QString &key, const QVariant &value)
{
    QSettings settings;
    settings.setValue(key, value);
}

void QthLocatorConfig::setValue(const QString &key, const QVariant &value, signal_ptr signal)
{
    QSettings settings;
    auto prev = settings.value(key);

    if (value != prev) {
        settings.setValue(key, value);
        emit std::bind(signal, this)();
    }
}

QString QthLocatorConfig::writeExportFile(const QString &fileName, const QString &text)
{
    QDir dir(QStandardPaths::writableLocation(QStandardPaths::AppDataLocation));
    if (!dir.mkpath(QStringLiteral("."))) {
        qWarning() << "Cannot create" << dir.path();
        return QString();
    }
    QFile file(dir.filePath(fileName));
    if (!file.open(QIODevice::WriteOnly | QIODevice::Truncate)
        || file.write(text.toUtf8()) < 0
        || !file.flush()) {
        qWarning() << "Cannot write" << file.fileName() << file.errorString();
        return QString();
    }
    return file.fileName();
}
